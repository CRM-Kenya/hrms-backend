import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import {
  GetApiV1HrmsMyLoansCalculateParams,
  PostApiV1HrmsLoansRequestsIdDecisionBody,
  PostApiV1HrmsMyLoansRequestsBody,
  PostApiV1HrmsMyLoansRequestsIdOfferResponseBody,
} from '@/domain/types/models/api.schemas'
import { HrLoanPolicy } from '@/infrastructure/orm/sqlize/models/HrLoanPolicy'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { approveStep, cancelApproval, declineStep, getApprovalDetails, startApproval, TApprovalOutcome } from './approvalEngine'
import { codeOf, kes, LOAN_ENTITY, LOAN_MODULE_CODE, notifyEmployee, round2, TLoanSelfDeps } from './loanCommon'
import { loanBookingDecisionUseCase } from './loanBookingUseCase'
import { DEFAULT_OFFER_CONTENT, fillOfferPlaceholders } from './loanUseCase'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

// B201 Loan Management, employee side: apply for a loan, follow it, answer the offer. HR decides the request.

const MAX_MONTHS_WHEN_FREE = 60
const grossOf = (employee: Employee) => Number(employee.emp_gross_salary) || Number(employee.emp_basic_salary) || 0

// ---------- the rules of a policy ----------

/** the most the employee can ask for under the policy: the policy amount, or a share or multiple of the gross salary */
const maxAmountOf = (policy: HrLoanPolicy, gross: number) => {
  const amount = Number(policy.amount)
  if (policy.amount_type === 'percent_of_salary') return round2((gross * amount) / 100)
  if (policy.amount_type === 'salary_multiple') return round2(gross * amount)
  return round2(amount)
}

/** why the employee cannot ask for a loan under the policy (null = they can) */
const blockedReason = async ({ loanRepo }: TLoanSelfDeps, employee: Employee, policy: HrLoanPolicy, transaction: Transaction): Promise<string | null> => {
  if (!policy.apply_all_designations && !(policy.designation_ids ?? []).includes(Number(employee.emp_designation_id))) return 'Your paygrade is not eligible for this loan'
  if (policy.eligibility !== 'all' && policy.eligibility !== employee.employment_status) {
    return policy.eligibility === 'confirmed' ? 'This loan is for confirmed staff' : 'This loan is for staff who are not confirmed yet'
  }
  if (policy.amount_type !== 'fixed' && !grossOf(employee)) return 'Your gross salary is not on record, so the loan limit cannot be worked out'
  if (!policy.allow_concurrent && (await loanRepo.countOpenLoans(employee.id, policy.id, transaction))) return 'You already have an open loan under this policy'
  return null
}

/** the months the employee may pick */
const durationRange = (policy: HrLoanPolicy) => {
  if (policy.duration_type === 'fixed' && policy.duration_months) return { min: policy.duration_months, max: policy.duration_months }
  if (policy.duration_type === 'maximum' && policy.duration_months) return { min: 1, max: policy.duration_months }
  return { min: 1, max: MAX_MONTHS_WHEN_FREE }
}

/** interest, total and the monthly deduction. Flat: the yearly rate on the amount for the months. Reducing: an equal monthly instalment on the falling balance. */
export const calculateLoan = (policy: Pick<HrLoanPolicy, 'interest_type' | 'interest_value'>, amount: number, months: number) => {
  const rate = Number(policy.interest_value) || 0
  let interest = 0
  if (policy.interest_type === 'flat') interest = (amount * rate * months) / 1200
  if (policy.interest_type === 'reducing') {
    const monthly = rate / 1200
    interest = monthly ? (amount * monthly * months) / (1 - (1 + monthly) ** -months) - amount : 0
  }
  const interestAmount = round2(interest)
  const total = round2(amount + interestAmount)
  return { interest_amount: interestAmount, total_repayable: total, monthly_deduction: round2(total / months) }
}

/** the first month a deduction can start: next month, or the one after when today is past the payroll cut off day */
const startMonthOf = (policy: HrLoanPolicy, now = dayjs()) => {
  const next = now.startOf('month').add(1, 'month')
  return (policy.cut_off_day && now.date() > policy.cut_off_day ? next.add(1, 'month') : next).format('YYYY-MM-DD')
}

const policyOut = async (deps: TLoanSelfDeps, employee: Employee, policy: HrLoanPolicy, transaction: Transaction) => {
  const gross = grossOf(employee)
  const reason = await blockedReason(deps, employee, policy, transaction)
  const range = durationRange(policy)
  return {
    id: policy.id,
    name: policy.name,
    description: policy.description,
    amount_type: policy.amount_type,
    max_amount: maxAmountOf(policy, gross),
    interest_type: policy.interest_type,
    interest_value: Number(policy.interest_value),
    duration_type: policy.duration_type,
    min_months: range.min,
    max_months: range.max,
    guarantor_count: policy.guarantor_count,
    repayment_mode: policy.repayment_mode,
    repayment_medium: policy.repayment_medium,
    require_offer_letter: policy.require_offer_letter,
    start_month: startMonthOf(policy),
    can_apply: reason === null,
    blocked_reason: reason,
  }
}

const loadEmployee = async ({ loanRepo }: TLoanSelfDeps, employeeId: number, transaction: Transaction) => {
  const employee = await loanRepo.findEmployeeForLoan(employeeId, transaction)
  if (!employee || !employee.is_active) throw notFoundError('Employee', employeeId)
  return employee
}

/** the policies the employee's organization offers, with what they can ask for under each */
export const myLoanPoliciesUseCase = async (deps: TLoanSelfDeps, employeeId: number, transaction: Transaction) => {
  const employee = await loadEmployee(deps, employeeId, transaction)
  const policies = await deps.loanRepo.listActivePoliciesOfOrganization(employee.emp_doc_sponsor_id ?? null, transaction)
  return { rows: await Promise.all(policies.map((p) => policyOut(deps, employee, p, transaction))) }
}

/** checks the amount and months against the policy and works out the repayment */
const quote = (employee: Employee, policy: HrLoanPolicy, amountInput: number, monthsInput: number | undefined) => {
  const amount = round2(Number(amountInput))
  if (!(amount > 0)) throw badRequestError('Enter the loan amount')
  const gross = grossOf(employee)
  const max = maxAmountOf(policy, gross)
  if (amount > max) throw badRequestError(`The most you can ask for under this policy is ${kes(max)}`)
  const range = durationRange(policy)
  const months = policy.duration_type === 'fixed' ? range.min : Number(monthsInput)
  if (!Number.isInteger(months) || months < range.min || months > range.max) {
    throw badRequestError(range.min === range.max ? `This loan is repaid over ${range.min} months` : `Choose between ${range.min} and ${range.max} months`)
  }
  const terms = calculateLoan(policy, amount, months)
  // the one third rule: the monthly deduction may not be more than a third of the pay
  const limit = policy.repayment_mode === 'none' || !gross ? null : round2(gross / 3)
  const withinOneThird = limit === null ? true : terms.monthly_deduction <= limit
  return { amount, months, ...terms, one_third_limit: limit, within_one_third: withinOneThird, start_month: startMonthOf(policy) }
}

export const myLoanCalculateUseCase = async (deps: TLoanSelfDeps, employeeId: number, query: Partial<GetApiV1HrmsMyLoansCalculateParams>, transaction: Transaction) => {
  const employee = await loadEmployee(deps, employeeId, transaction)
  const policyId = Number(query.policy_id)
  if (!Number.isInteger(policyId) || policyId < 1) throw badRequestError('Choose the loan policy')
  const policy = await deps.loanRepo.findPolicy(policyId, transaction)
  if (!policy || !policy.is_active) throw notFoundError('Loan policy', policyId)
  const terms = quote(employee, policy, Number(query.amount), query.duration_months === undefined ? undefined : Number(query.duration_months))
  return { policy_id: policy.id, ...terms }
}

/** employees of the same organization the employee can name as guarantors */
export const myLoanGuarantorsUseCase = async ({ loanRepo }: TLoanSelfDeps, employeeId: number, search: string, transaction: Transaction) => {
  const employee = await loanRepo.findEmployeeForLoan(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  if (!search.trim()) return { rows: [] }
  const rows = await loanRepo.searchGuarantors(search, employee.emp_doc_sponsor_id ?? null, employeeId, transaction)
  return { rows: rows.map((e) => ({ id: e.id, code: e.code, employee_name: e.employee_name })) }
}

// ---------- the request ----------

/** the approval decided: approved loans wait for their offer letter (when the policy has one), declined ones are closed */
const settle = async (deps: TLoanSelfDeps, request: HrLoanRequest, outcome: Pick<TApprovalOutcome, 'status'>, actorId: number, transaction: Transaction) => {
  if (outcome.status === 'approved') {
    const policy = await deps.loanRepo.findPolicy(request.policy_id, transaction)
    await deps.loanRepo.updateRequest(request, { status: 'approved', offer_status: policy?.require_offer_letter ? 'pending' : 'none', updated_by: actorId }, transaction)
    await notifyEmployee(deps, 'loan.request.approved', request, actorId, transaction)
  } else if (outcome.status === 'declined') {
    await deps.loanRepo.updateRequest(request, { status: 'declined', updated_by: actorId }, transaction)
    await notifyEmployee(deps, 'loan.request.declined', request, actorId, transaction)
  }
}

export const myLoanApplyUseCase = async (deps: TLoanSelfDeps, employeeId: number, input: PostApiV1HrmsMyLoansRequestsBody, transaction: Transaction) => {
  const { loanRepo, approvalRepo } = deps
  const employee = await loadEmployee(deps, employeeId, transaction)
  const policy = await loanRepo.findPolicy(Number(input.policy_id), transaction)
  const organizationId = employee.emp_doc_sponsor_id ?? null
  // a policy of another organization is not offered, so it is "not found" to this employee
  if (!policy || !policy.is_active || (policy.organization_id && policy.organization_id !== organizationId)) throw notFoundError('Loan policy', input.policy_id)
  const reason = await blockedReason(deps, employee, policy, transaction)
  if (reason) throw badRequestError(reason)
  const terms = quote(employee, policy, Number(input.amount), input.duration_months === undefined ? undefined : Number(input.duration_months))
  if (!terms.within_one_third) {
    throw badRequestError(`The monthly repayment of ${kes(terms.monthly_deduction)} is more than one third of your pay (limit ${kes(terms.one_third_limit ?? 0)}). Ask for less or choose more months.`)
  }
  const guarantorIds = [...new Set((input.guarantor_ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0))]
  if (guarantorIds.includes(employeeId)) throw badRequestError('You cannot be your own guarantor')
  if (guarantorIds.length !== policy.guarantor_count) {
    throw badRequestError(policy.guarantor_count ? `Choose ${policy.guarantor_count} guarantor${policy.guarantor_count > 1 ? 's' : ''}` : 'This loan has no guarantors')
  }
  if (guarantorIds.length && (await loanRepo.findGuarantors(guarantorIds, organizationId, transaction)).length !== guarantorIds.length) {
    throw badRequestError('A guarantor must be an active employee of your organization')
  }
  const request = await loanRepo.createRequest(
    {
      policy_id: policy.id,
      employee_id: employeeId,
      organization_id: organizationId,
      amount: terms.amount,
      interest_amount: terms.interest_amount,
      duration_months: terms.months,
      monthly_deduction: terms.monthly_deduction,
      start_month: terms.start_month,
      reason: input.reason?.trim() || null,
      guarantor_ids: guarantorIds,
      status: 'pending',
      offer_status: 'none',
      created_by: employeeId,
    },
    transaction,
  )
  if (policy.request_workflow_id) {
    const outcome = await startApproval(
      { moduleCode: LOAN_MODULE_CODE, entityType: LOAN_ENTITY, entityId: request.id, workflowId: policy.request_workflow_id, policyId: null, requesterId: employeeId, initiatedBy: employeeId },
      approvalRepo,
      transaction,
    )
    await settle(deps, request, outcome, employeeId, transaction)
  }
  return { success: true, id: request.id, code: codeOf(request.id), status: (await loanRepo.findRequest(request.id, transaction))!.status }
}

const guarantorNames = async ({ loanRepo }: TLoanSelfDeps, request: HrLoanRequest, transaction: Transaction) => {
  const ids = request.guarantor_ids ?? []
  if (!ids.length) return []
  return (await loanRepo.findGuarantors(ids, null, transaction)).map((e) => ({ id: e.id, code: e.code, employee_name: e.employee_name }))
}

const ownOut = (r: HrLoanRequest) => ({
  id: r.id,
  code: codeOf(r.id),
  policy_id: r.policy_id,
  policy: r.policy ? { id: r.policy.id, name: r.policy.name } : null,
  amount: Number(r.amount),
  interest_amount: Number(r.interest_amount),
  total_repayable: round2(Number(r.amount) + Number(r.interest_amount)),
  duration_months: r.duration_months,
  monthly_deduction: Number(r.monthly_deduction),
  start_month: r.start_month,
  payment_date: r.payment_date,
  reason: r.reason,
  status: r.status,
  offer_status: r.offer_status,
  offer_sent_at: r.offer_sent_at,
  offer_responded_at: r.offer_responded_at,
  booking_status: r.booking_status,
  outstanding_balance: Number(r.outstanding_balance),
  created_at: r.created_at,
})

export const myLoanListUseCase = async ({ loanRepo }: TLoanSelfDeps, employeeId: number, filters: { page: number; pageSize: number; status?: string }, transaction: Transaction) => {
  const { rows, count } = await loanRepo.listRequestsOfEmployee(employeeId, { ...filters }, transaction)
  return { rows: rows.map(ownOut), count }
}

const loadOwn = async ({ loanRepo }: TLoanSelfDeps, id: number, employeeId: number, transaction: Transaction) => {
  const request = await loanRepo.findRequest(id, transaction)
  // another employee's loan is "not found", not "forbidden"
  if (!request || request.employee_id !== employeeId) throw notFoundError('Loan request', id)
  return request
}

export const myLoanGetUseCase = async (deps: TLoanSelfDeps, id: number, employeeId: number, transaction: Transaction) => {
  const request = await loadOwn(deps, id, employeeId, transaction)
  return {
    ...ownOut(request),
    guarantors: await guarantorNames(deps, request, transaction),
    approval: await getApprovalDetails({ entityType: LOAN_ENTITY, entityId: id }, deps.approvalRepo, transaction),
  }
}

export const myLoanCancelUseCase = async (deps: TLoanSelfDeps, id: number, employeeId: number, transaction: Transaction) => {
  const request = await loadOwn(deps, id, employeeId, transaction)
  if (request.status !== 'pending') throw conflictError('Only a loan request waiting for a decision can be cancelled')
  await cancelApproval({ entityType: LOAN_ENTITY, entityId: id, actorId: employeeId }, deps.approvalRepo, transaction)
  await deps.loanRepo.updateRequest(request, { status: 'cancelled', updated_by: employeeId }, transaction)
  return { success: true }
}

// ---------- the offer letter ----------

const offerLetterHtml = (request: HrLoanRequest, employee: Employee) => {
  const months = request.duration_months
  const start = dayjs(request.start_month ?? undefined)
  const [first, ...rest] = employee.employee_name.trim().split(/\s+/)
  const template = request.policy?.offer_template
  const body = fillOfferPlaceholders(template?.content ?? DEFAULT_OFFER_CONTENT, {
    'full name': employee.employee_name,
    'first name': first ?? '',
    'last name': rest.length ? rest[rest.length - 1]! : '',
    'loan amount': kes(Number(request.amount)),
    'monthly repayment': kes(Number(request.monthly_deduction)),
    'loan duration': `${months} month${months > 1 ? 's' : ''}`,
    'start month': start.format('MMMM YYYY'),
    'end month': start.add(months - 1, 'month').format('MMMM YYYY'),
    date: dayjs(request.offer_sent_at ?? undefined).format('ddd MMM DD YYYY'),
    address: '',
  })
  return `<!doctype html><html><head><meta charset="utf-8"><title>Loan offer ${codeOf(request.id)}</title></head><body style="font-family:Arial,sans-serif;max-width:760px;margin:32px auto;line-height:1.5">${body}</body></html>`
}

/** the offer letter of a loan whose offer HR has sent, with the employee's own figures */
export const myLoanOfferUseCase = async (deps: TLoanSelfDeps, id: number, employeeId: number, transaction: Transaction) => {
  await loadOwn(deps, id, employeeId, transaction)
  const request = await deps.loanRepo.findRequestForLetter(id, transaction)
  if (!request) throw notFoundError('Loan request', id)
  if (!['sent', 'accepted', 'declined'].includes(request.offer_status)) throw badRequestError('There is no offer for this loan yet')
  return offerLetterHtml(request, request.employee)
}

export const myLoanOfferResponseUseCase = async (deps: TLoanSelfDeps, id: number, employeeId: number, input: PostApiV1HrmsMyLoansRequestsIdOfferResponseBody, transaction: Transaction) => {
  const request = await loadOwn(deps, id, employeeId, transaction)
  if (request.status !== 'approved' || request.offer_status !== 'sent') throw conflictError('This loan has no offer waiting for your answer')
  const accepted = input.response === 'accept'
  // declining the offer ends the loan request; accepting leaves it approved, ready for HR to book
  await deps.loanRepo.updateRequest(
    request,
    { offer_status: accepted ? 'accepted' : 'declined', offer_responded_at: new Date(), ...(accepted ? {} : { status: 'cancelled' as const }), updated_by: employeeId },
    transaction,
  )
  return { success: true, offer_status: accepted ? 'accepted' : 'declined' }
}

/** the employees whose offers were just sent hear about it */
export const loanOffersSentNotifyUseCase = async (deps: TLoanSelfDeps, ids: number[], actorId: number, transaction: Transaction) => {
  for (const request of await deps.loanRepo.findRequests(ids, transaction)) await notifyEmployee(deps, 'loan.offer.sent', request, actorId, transaction)
}

// ---------- HR decides a request ----------

export const loanRequestDecisionUseCase = async (deps: TLoanSelfDeps, id: number, input: PostApiV1HrmsLoansRequestsIdDecisionBody, actorId: number, transaction: Transaction) => {
  const { loanRepo, approvalRepo } = deps
  const request = await loanRepo.findRequest(id, transaction)
  if (!request) throw notFoundError('Loan request', id)
  // an approved loan whose booking is with the approvers: the same decision, on the booking
  if (request.status === 'approved' && request.booking_status === 'pending') return loanBookingDecisionUseCase(deps, request, input, actorId, transaction)
  if (request.status !== 'pending') throw badRequestError('Only a loan request waiting for a decision can be approved or declined')
  // a request that went through an approval workflow is decided by its approvers, step by step
  const approval = await approvalRepo.getCurrent(LOAN_ENTITY, id, transaction)
  if (approval?.status === 'pending') {
    const entity = { entityType: LOAN_ENTITY, entityId: id, actorId, comment: input.comment }
    const outcome = input.decision === 'approve' ? await approveStep(entity, approvalRepo, transaction) : await declineStep(entity, approvalRepo, transaction)
    await settle(deps, request, outcome, actorId, transaction)
    return { success: true, status: (await loanRepo.findRequest(id, transaction))!.status }
  }
  if (input.decision === 'decline' && !input.comment?.trim()) throw badRequestError('Give a reason for declining the request')
  if (input.decision === 'decline') await loanRepo.updateRequest(request, { reason: [request.reason, `Declined: ${input.comment!.trim()}`].filter(Boolean).join('\n') }, transaction)
  await settle(deps, request, { status: input.decision === 'approve' ? 'approved' : 'declined' }, actorId, transaction)
  return { success: true, status: input.decision === 'approve' ? ('approved' as const) : ('declined' as const) }
}
