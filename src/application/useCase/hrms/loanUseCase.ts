import { Transaction } from 'sequelize'
import { PostApiV1HrmsLoansPoliciesBody, PostApiV1HrmsLoansTemplatesBody } from '@/domain/types/models/api.schemas'
import { mySqlLoanRepoPort, TLoanPaging, TLoanRequestFilters } from '@/application/port/mysql/hrms/mySqlLoanRepoPort'
import { HrLoanPolicy } from '@/infrastructure/orm/sqlize/models/HrLoanPolicy'
import { HrLoanOfferTemplate } from '@/infrastructure/orm/sqlize/models/HrLoanOfferTemplate'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { badRequestError, notFoundError } from './employeeCommon'

// B201 Loan Management, admin side: loan policies, offer letter templates, loan requests, offers and the dashboard

export const AMOUNT_TYPES = [
  { value: 'fixed', label: 'Fixed amount' },
  { value: 'percent_of_salary', label: 'Percent of gross salary' },
  { value: 'salary_multiple', label: 'Multiple of gross salary' },
]
export const INTEREST_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'flat', label: 'Flat rate' },
  { value: 'reducing', label: 'Reducing balance' },
]
export const DURATION_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'fixed', label: 'Fixed number of months' },
  { value: 'maximum', label: 'Up to a maximum number of months' },
]
export const REPAYMENT_MODES = [
  { value: 'monthly_net', label: 'Monthly net pay' },
  { value: 'monthly_gross', label: 'Monthly gross pay' },
  { value: 'none', label: 'None (one third rule not checked)' },
]
export const REPAYMENT_MEDIUMS = [
  { value: 'payroll', label: 'Payroll' },
  { value: 'off_payroll', label: 'Off payroll' },
]
export const ELIGIBILITY = [
  { value: 'confirmed', label: 'Confirmed staff' },
  { value: 'unconfirmed', label: 'Unconfirmed staff' },
  { value: 'all', label: 'All staff' },
]
/** the words HR can put in an offer letter: {full name} ... */
export const OFFER_PLACEHOLDERS = [
  { key: 'full name', label: 'Full Name' },
  { key: 'first name', label: 'First Name' },
  { key: 'last name', label: 'Last Name' },
  { key: 'loan amount', label: 'Loan Amount' },
  { key: 'monthly repayment', label: 'Monthly Repayment' },
  { key: 'loan duration', label: 'Loan Duration' },
  { key: 'start month', label: 'Start Month' },
  { key: 'end month', label: 'End Month' },
  { key: 'date', label: 'Date' },
  { key: 'address', label: 'Address' },
]
export const DEFAULT_OFFER_CONTENT = `<p>Dear {full name},</p>
<p>Below is the Loan Offer details</p>
<p>Loan Amount: {loan amount}<br/>Monthly Repayment: {monthly repayment}<br/>Loan Duration: {loan duration}<br/>Start Month: {start month}<br/>End Month: {end month}</p>
<p>Date: {date}</p>`

export type TLoanDeps = { loanRepo: mySqlLoanRepoPort<Transaction> }
type TPaging = TLoanPaging

const asIds = (value: unknown): number[] => (Array.isArray(value) ? [...new Set(value.map(Number).filter((n) => Number.isInteger(n) && n > 0))] : [])

/** lists for the policy form, the filters and the offer template page */
export const loanLookupsUseCase = async ({ loanRepo }: TLoanDeps, transaction: Transaction) => {
  const [policies, templates, designations, workflows] = await Promise.all([
    loanRepo.activePolicyRefs(transaction),
    loanRepo.activeTemplateRefs(transaction),
    loanRepo.designationRefs(transaction),
    loanRepo.activeWorkflowRefs(transaction),
  ])
  return {
    policies,
    templates,
    designations,
    workflows,
    amount_types: AMOUNT_TYPES,
    interest_types: INTEREST_TYPES,
    duration_types: DURATION_TYPES,
    repayment_modes: REPAYMENT_MODES,
    repayment_mediums: REPAYMENT_MEDIUMS,
    eligibility: ELIGIBILITY,
    placeholders: OFFER_PLACEHOLDERS,
    default_offer_content: DEFAULT_OFFER_CONTENT,
  }
}

// ---------- offer letter templates ----------

const templateOut = (t: HrLoanOfferTemplate & { policies_count?: number }) => ({
  id: t.id,
  name: t.name,
  organization_id: t.organization_id,
  content: t.content,
  file_path: t.file_path,
  is_active: t.is_active,
  policies_count: Number(t.get('policies_count') ?? 0),
  created_at: t.created_at,
})

/** the body of POST/PUT /hrms/loans/templates, generated from api-docs/hrms.yaml */
export type TTemplateInput = PostApiV1HrmsLoansTemplatesBody

export const loanTemplateListUseCase = async ({ loanRepo }: TLoanDeps, paging: TPaging, transaction: Transaction) => {
  const { rows, count } = await loanRepo.listTemplates(paging, transaction)
  return { rows: rows.map(templateOut), count }
}

export const loanTemplateGetUseCase = async ({ loanRepo }: TLoanDeps, id: number, transaction: Transaction) => {
  const row = await loanRepo.findTemplate(id, transaction)
  if (!row) throw notFoundError('Loan offer template', id)
  return templateOut(row)
}

export const loanTemplateSaveUseCase = async ({ loanRepo }: TLoanDeps, id: number | null, input: TTemplateInput, actorId: number, transaction: Transaction) => {
  const name = String(input.name ?? '').trim()
  if (!name) throw badRequestError('Name is required')
  const row = id ? await loanRepo.findTemplate(id, transaction) : null
  if (id && !row) throw notFoundError('Loan offer template', id)
  const organizationId = row ? row.organization_id ?? null : chooseOrganization(input.organization_id)
  const clash = await loanRepo.findActiveTemplateByName(name, organizationId, id, transaction)
  if (clash) throw badRequestError('A template with this name already exists')
  const data = { name, content: input.content ?? null, file_path: input.file_path ?? null, is_active: input.is_active === 0 ? 0 : 1 }
  if (row) return templateOut(await loanRepo.updateTemplate(row, { ...data, updated_by: actorId }, transaction))
  return templateOut(await loanRepo.createTemplate({ ...data, organization_id: organizationId, created_by: actorId }, transaction))
}

export const loanTemplateDeleteUseCase = async ({ loanRepo }: TLoanDeps, id: number, actorId: number, transaction: Transaction) => {
  const row = await loanRepo.findTemplate(id, transaction)
  if (!row) throw notFoundError('Loan offer template', id)
  const used = await loanRepo.countActivePoliciesOfTemplate(id, transaction)
  if (used) throw badRequestError('This template is used by a loan policy', 'Choose another template in the policy first.')
  await loanRepo.updateTemplate(row, { is_active: 0, updated_by: actorId }, transaction)
  return { deleted: true }
}

const sampleValues = (): Record<string, string> => ({
  'full name': 'Jane Wanjiru Kamau',
  'first name': 'Jane',
  'last name': 'Kamau',
  'loan amount': 'KES 120,000.00',
  'monthly repayment': 'KES 10,000.00',
  'loan duration': '12 months',
  'start month': 'January 2027',
  'end month': 'December 2027',
  date: new Date().toDateString(),
  address: 'P.O. Box 12345, Nairobi',
})

export const fillOfferPlaceholders = (content: string, values: Record<string, string>) =>
  content.replace(/\{([a-z ]+)\}/gi, (whole, key: string) => values[key.trim().toLowerCase()] ?? whole)

/** the letter as an employee would get it, with made-up values */
export const loanTemplatePreviewUseCase = async ({ loanRepo }: TLoanDeps, id: number, transaction: Transaction) => {
  const row = await loanRepo.findTemplate(id, transaction)
  if (!row) throw notFoundError('Loan offer template', id)
  return `<!doctype html><html><head><meta charset="utf-8"><title>${row.name}</title></head><body style="font-family:Arial,sans-serif;max-width:760px;margin:32px auto;line-height:1.5">${fillOfferPlaceholders(row.content ?? DEFAULT_OFFER_CONTENT, sampleValues())}</body></html>`
}

// ---------- loan policies ----------

/** the body of POST/PUT /hrms/loans/policies, generated from api-docs/hrms.yaml (npm run orval) */
export type TPolicyInput = PostApiV1HrmsLoansPoliciesBody

const policyOut = (p: HrLoanPolicy) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  organization_id: p.organization_id,
  amount_type: p.amount_type,
  amount: Number(p.amount),
  interest_type: p.interest_type,
  interest_value: Number(p.interest_value),
  duration_type: p.duration_type,
  duration_months: p.duration_months,
  guarantor_count: p.guarantor_count,
  repayment_mode: p.repayment_mode,
  repayment_medium: p.repayment_medium,
  eligibility: p.eligibility,
  ledger_code: p.ledger_code,
  cut_off_day: p.cut_off_day,
  payroll_batch: p.payroll_batch,
  can_liquidate: p.can_liquidate,
  allow_concurrent: p.allow_concurrent,
  apply_all_designations: p.apply_all_designations,
  designation_ids: p.designation_ids ?? [],
  require_offer_letter: p.require_offer_letter,
  offer_template_id: p.offer_template_id,
  offer_template: p.offer_template ? { id: p.offer_template.id, name: p.offer_template.name } : null,
  request_workflow_id: p.request_workflow_id,
  request_workflow: p.request_workflow ? { id: p.request_workflow.id, name: p.request_workflow.name } : null,
  booking_workflow_id: p.booking_workflow_id,
  booking_workflow: p.booking_workflow ? { id: p.booking_workflow.id, name: p.booking_workflow.name } : null,
  requests_count: Number(p.get('requests_count') ?? 0),
  is_active: p.is_active,
  created_at: p.created_at,
})

export const loanPolicyListUseCase = async ({ loanRepo }: TLoanDeps, filters: TPaging & { is_active?: number }, transaction: Transaction) => {
  const { rows, count } = await loanRepo.listPolicies(filters, transaction)
  return { rows: rows.map(policyOut), count }
}

export const loanPolicyGetUseCase = async ({ loanRepo }: TLoanDeps, id: number, transaction: Transaction) => {
  const row = await loanRepo.findPolicy(id, transaction)
  if (!row) throw notFoundError('Loan policy', id)
  return policyOut(row)
}

const assertWorkflow = async ({ loanRepo }: TLoanDeps, id: number | null | undefined, label: string, transaction: Transaction) => {
  if (!id) throw badRequestError(`${label} is required`)
  const workflow = await loanRepo.findWorkflow(id, transaction)
  if (!workflow) throw badRequestError(`${label}: the approval workflow does not exist`)
  if (!workflow.is_active) throw badRequestError(`${label}: the approval workflow is not active`)
}

export const loanPolicySaveUseCase = async (deps: TLoanDeps, id: number | null, input: TPolicyInput, actorId: number, transaction: Transaction) => {
  const { loanRepo } = deps
  const row = id ? await loanRepo.findPolicy(id, transaction) : null
  if (id && !row) throw notFoundError('Loan policy', id)
  const name = String(input.name ?? '').trim()
  if (!name) throw badRequestError('Name is required')
  const amountType = input.amount_type ?? 'fixed'
  const amount = Number(input.amount ?? 0)
  if (!(amount > 0)) throw badRequestError('Amount must be more than zero')
  if (amountType === 'percent_of_salary' && amount > 100) throw badRequestError('A percent of salary cannot be more than 100')
  const interestType = input.interest_type ?? 'none'
  const interestValue = interestType === 'none' ? 0 : Number(input.interest_value ?? 0)
  if (interestType !== 'none' && !(interestValue > 0)) throw badRequestError('Interest rate must be more than zero')
  const durationType = input.duration_type ?? 'none'
  const durationMonths = durationType === 'none' ? null : Number(input.duration_months ?? 0) || null
  if (durationType !== 'none' && !durationMonths) throw badRequestError('Loan duration needs the number of months')
  const cutOff = input.cut_off_day === null || input.cut_off_day === undefined ? null : Number(input.cut_off_day)
  if (cutOff !== null && (cutOff < 1 || cutOff > 31)) throw badRequestError('Cut off day must be between 1 and 31')
  const requireOffer = input.require_offer_letter === 0 ? 0 : 1
  if (requireOffer && !input.offer_template_id) throw badRequestError('Choose the loan offer template')
  if (input.offer_template_id) {
    const template = await loanRepo.findActiveTemplate(input.offer_template_id, transaction)
    if (!template) throw badRequestError('The loan offer template does not exist')
  }
  await assertWorkflow(deps, input.request_workflow_id, 'Loan request approvals', transaction)
  await assertWorkflow(deps, input.booking_workflow_id, 'Loan booking approvals', transaction)
  const allDesignations = input.apply_all_designations === 0 ? 0 : 1
  const designationIds = allDesignations ? [] : asIds(input.designation_ids)
  if (!allDesignations && !designationIds.length) throw badRequestError('Select the eligible paygrades')
  const organizationId = row ? row.organization_id ?? null : chooseOrganization(input.organization_id)
  const clash = await loanRepo.findActivePolicyByName(name, organizationId, id, transaction)
  if (clash) throw badRequestError('A loan policy with this name already exists')
  const data = {
    name,
    description: input.description ?? null,
    amount_type: amountType,
    amount,
    interest_type: interestType,
    interest_value: interestValue,
    duration_type: durationType,
    duration_months: durationMonths,
    guarantor_count: Math.max(0, Math.min(5, Number(input.guarantor_count ?? 0) || 0)),
    repayment_mode: input.repayment_mode ?? 'monthly_net',
    repayment_medium: input.repayment_medium ?? 'payroll',
    eligibility: input.eligibility ?? 'confirmed',
    ledger_code: input.ledger_code?.trim() || null,
    cut_off_day: cutOff,
    payroll_batch: input.payroll_batch ? Number(input.payroll_batch) : null,
    can_liquidate: input.can_liquidate ? 1 : 0,
    allow_concurrent: input.allow_concurrent ? 1 : 0,
    apply_all_designations: allDesignations,
    designation_ids: designationIds,
    require_offer_letter: requireOffer,
    offer_template_id: requireOffer ? input.offer_template_id ?? null : null,
    request_workflow_id: input.request_workflow_id ?? null,
    booking_workflow_id: input.booking_workflow_id ?? null,
    is_active: input.is_active === 0 ? 0 : 1,
  }
  const saved = row ? await loanRepo.updatePolicy(row, { ...data, updated_by: actorId }, transaction) : await loanRepo.createPolicy({ ...data, organization_id: organizationId, created_by: actorId }, transaction)
  return loanPolicyGetUseCase(deps, saved.id, transaction)
}

export const loanPolicyDeleteUseCase = async ({ loanRepo }: TLoanDeps, id: number, actorId: number, transaction: Transaction) => {
  const row = await loanRepo.findPolicy(id, transaction)
  if (!row) throw notFoundError('Loan policy', id)
  // a policy with loans is only switched off, so the loans keep their terms
  if (await loanRepo.countRequestsOfPolicy(id, transaction)) {
    await loanRepo.updatePolicy(row, { is_active: 0, updated_by: actorId }, transaction)
    return { deactivated: true }
  }
  await loanRepo.destroyPolicy(row, transaction)
  return { deactivated: false }
}

// ---------- loan requests and offers ----------

const requestOut = (r: HrLoanRequest) => ({
  id: r.id,
  policy_id: r.policy_id,
  policy: r.policy ? { id: r.policy.id, name: r.policy.name } : null,
  employee: r.employee ? { id: r.employee.id, code: r.employee.code, employee_name: r.employee.employee_name } : null,
  organization_id: r.organization_id,
  amount: Number(r.amount),
  interest_amount: Number(r.interest_amount),
  duration_months: r.duration_months,
  monthly_deduction: Number(r.monthly_deduction),
  start_month: r.start_month,
  payment_date: r.payment_date,
  reason: r.reason,
  status: r.status,
  offer_status: r.offer_status,
  offer_sent_at: r.offer_sent_at,
  booking_status: r.booking_status,
  booked_at: r.booked_at,
  outstanding_balance: Number(r.outstanding_balance),
  settled_early: Boolean(r.liquidated_at),
  liquidation_amount: r.liquidation_amount === null ? null : Number(r.liquidation_amount),
  created_at: r.created_at,
})

export const loanRequestListUseCase = async ({ loanRepo }: TLoanDeps, filters: TLoanRequestFilters, transaction: Transaction) => {
  const { rows, count } = await loanRepo.listRequests(filters, transaction)
  return { rows: rows.map(requestOut), count }
}

export const loanRequestGetUseCase = async ({ loanRepo }: TLoanDeps, id: number, transaction: Transaction) => {
  const row = await loanRepo.findRequest(id, transaction)
  if (!row) throw notFoundError('Loan request', id)
  return requestOut(row)
}

/** releases the offers of approved loans to the employees (they accept them in Self Service) */
export const loanOffersSendUseCase = async ({ loanRepo }: TLoanDeps, ids: number[], actorId: number, transaction: Transaction) => {
  const unique = asIds(ids)
  if (!unique.length) throw badRequestError('Select the loan offers to send')
  const rows = await loanRepo.findRequests(unique, transaction)
  const sent: number[] = []
  const skipped: { id: number; reason: string }[] = []
  for (const row of rows) {
    if (row.status !== 'approved' || row.offer_status !== 'pending') {
      skipped.push({ id: row.id, reason: row.offer_status === 'sent' ? 'The offer was already sent' : 'Only an approved loan with a pending offer can be sent' })
      continue
    }
    await loanRepo.updateRequest(row, { offer_status: 'sent', offer_sent_at: new Date(), updated_by: actorId }, transaction)
    sent.push(row.id)
  }
  const found = new Set(rows.map((r) => r.id))
  for (const id of unique) if (!found.has(id)) skipped.push({ id, reason: 'The loan request was not found' })
  return { sent: sent.length, sent_ids: sent, skipped }
}

// ---------- dashboard ----------

export const loanDashboardUseCase = async ({ loanRepo }: TLoanDeps, transaction: Transaction) => {
  const byStatus = await loanRepo.requestTotalsByStatus(transaction)
  const count = (status: string) => byStatus.find((x) => x.status === status)?.n ?? 0
  const perPolicy = await loanRepo.requestTotalsByPolicy(transaction)
  return {
    widgets: {
      total_requests: byStatus.reduce((sum, x) => sum + x.n, 0),
      pending: count('pending'),
      approved: count('approved'),
      booked: count('booked'),
      declined: count('declined'),
      awaiting_offer: await loanRepo.countAwaitingOffer(transaction),
      active_loan_amount: byStatus.find((x) => x.status === 'booked')?.amount ?? 0,
    },
    requests_per_policy: perPolicy.map((p) => ({ name: p.name ?? 'Removed policy', requests: p.requests, amount: p.amount })),
  }
}
