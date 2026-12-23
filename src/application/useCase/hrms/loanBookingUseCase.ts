import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { PostApiV1HrmsLoansRequestsIdBookBody, PostApiV1HrmsLoansRepaymentsIdPaidBody, PostApiV1HrmsLoansRepaymentsDeductMonthBody } from '@/domain/types/models/api.schemas'
import { HrLoanPolicy } from '@/infrastructure/orm/sqlize/models/HrLoanPolicy'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { HrLoanRepayment } from '@/infrastructure/orm/sqlize/models/HrLoanRepayment'
import { approveStep, cancelApproval, declineStep, startApproval, TApprovalOutcome } from './approvalEngine'
import { codeOf, kes, LOAN_BOOKING_ENTITY, LOAN_MODULE_CODE, notifyEmployee, round2, TLoanSelfDeps } from './loanCommon'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

// B201 Loan Management: booking an approved loan (its payment date and repayment schedule) and the monthly deductions

/** a month as 2027-01 (the month number 01 to 12) */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

type TScheduleRow = { installment_no: number; due_month: string; principal: number; interest: number; amount: number; balance_after: number }

/**
 * The monthly installments of a loan. Flat interest is spread evenly with the principal; reducing balance charges each month's
 * interest on what is still owed, so the interest falls and the principal part grows. The last installment takes the rounding.
 * balance_after is what is still to be paid after the installment (principal and interest still to come).
 */
export const buildSchedule = (
  loan: Pick<HrLoanRequest, 'amount' | 'interest_amount' | 'duration_months' | 'monthly_deduction'> & { start_month: string },
  policy: Pick<HrLoanPolicy, 'interest_type' | 'interest_value'>,
): TScheduleRow[] => {
  const amount = Number(loan.amount)
  const interestTotal = Number(loan.interest_amount)
  const months = loan.duration_months
  const monthlyRate = (Number(policy.interest_value) || 0) / 1200
  const rows: Omit<TScheduleRow, 'balance_after'>[] = []
  let principalLeft = amount
  let interestLeft = interestTotal
  for (let i = 1; i <= months; i += 1) {
    const last = i === months
    let interest: number
    let principal: number
    if (policy.interest_type === 'reducing') {
      interest = last ? round2(interestLeft) : round2(principalLeft * monthlyRate)
      principal = last ? round2(principalLeft) : round2(Number(loan.monthly_deduction) - interest)
    } else {
      interest = last ? round2(interestLeft) : round2(interestTotal / months)
      principal = last ? round2(principalLeft) : round2(amount / months)
    }
    principalLeft = round2(principalLeft - principal)
    interestLeft = round2(interestLeft - interest)
    rows.push({ installment_no: i, due_month: dayjs(loan.start_month).startOf('month').add(i - 1, 'month').format('YYYY-MM-DD'), principal, interest, amount: round2(principal + interest) })
  }
  let toPay = round2(rows.reduce((sum, r) => sum + r.amount, 0))
  return rows.map((r) => {
    toPay = round2(toPay - r.amount)
    return { ...r, balance_after: Math.max(toPay, 0) }
  })
}

const repaymentOut = (r: HrLoanRepayment) => ({
  id: r.id,
  installment_no: r.installment_no,
  due_month: r.due_month,
  principal: Number(r.principal),
  interest: Number(r.interest),
  amount: Number(r.amount),
  balance_after: Number(r.balance_after),
  status: r.status,
  paid_on: r.paid_on,
  payroll_ref: r.payroll_ref,
})

// ---------- booking ----------

/** the loan is booked: payment date, first deduction month, schedule, balance and a notice to the employee */
const performBooking = async (deps: TLoanSelfDeps, request: HrLoanRequest, policy: HrLoanPolicy, paymentDate: string, actorId: number, transaction: Transaction) => {
  const { loanRepo } = deps
  // the first deduction is never in or before the month of the payment
  const earliest = dayjs(paymentDate).startOf('month').add(1, 'month')
  const asked = request.start_month ? dayjs(request.start_month) : earliest
  const start = (asked.isBefore(earliest) ? earliest : asked).format('YYYY-MM-DD')
  const schedule = buildSchedule({ ...request.get({ plain: true }), start_month: start } as never, policy)
  await loanRepo.createRepayments(
    schedule.map((row) => ({ ...row, loan_request_id: request.id, employee_id: request.employee_id, organization_id: request.organization_id, status: 'due' as const, created_by: actorId })),
    transaction,
  )
  const total = round2(schedule.reduce((sum, r) => sum + r.amount, 0))
  await loanRepo.updateRequest(
    request,
    { status: 'booked', payment_date: paymentDate, start_month: start, booking_status: 'none', booked_at: new Date(), booked_by: actorId, outstanding_balance: total, updated_by: actorId },
    transaction,
  )
  await notifyEmployee(deps, 'loan.booked', request, actorId, transaction, { '#Month': dayjs(start).format('MMMM YYYY') })
}

/** the booking approval decided: approved books the loan, declined lets HR book it again */
const settleBooking = async (deps: TLoanSelfDeps, request: HrLoanRequest, outcome: Pick<TApprovalOutcome, 'status'>, actorId: number, transaction: Transaction) => {
  if (outcome.status === 'approved') {
    const policy = await deps.loanRepo.findPolicy(request.policy_id, transaction)
    await performBooking(deps, request, policy!, request.payment_date as string, actorId, transaction)
  } else if (outcome.status === 'declined') {
    await deps.loanRepo.updateRequest(request, { booking_status: 'declined', updated_by: actorId }, transaction)
  }
}

export const loanBookUseCase = async (deps: TLoanSelfDeps, id: number, input: PostApiV1HrmsLoansRequestsIdBookBody, actorId: number, transaction: Transaction) => {
  const { loanRepo, approvalRepo } = deps
  const request = await loanRepo.findRequest(id, transaction)
  if (!request) throw notFoundError('Loan request', id)
  if (request.status === 'booked' || request.status === 'completed') throw conflictError('This loan is already booked')
  if (request.status !== 'approved') throw badRequestError('Only an approved loan can be booked')
  if (request.booking_status === 'pending') throw conflictError('The booking of this loan is waiting for its approvers')
  const policy = await loanRepo.findPolicy(request.policy_id, transaction)
  if (!policy) throw notFoundError('Loan policy', request.policy_id)
  if (policy.require_offer_letter && request.offer_status !== 'accepted') throw badRequestError('The employee has not accepted the offer letter yet')
  const paymentDate = dayjs(input.payment_date)
  if (!input.payment_date || !paymentDate.isValid()) throw badRequestError('Choose the payment date')
  const date = paymentDate.format('YYYY-MM-DD')
  if (policy.booking_workflow_id) {
    const outcome = await startApproval(
      { moduleCode: LOAN_MODULE_CODE, entityType: LOAN_BOOKING_ENTITY, entityId: id, workflowId: policy.booking_workflow_id, policyId: null, requesterId: request.employee_id, initiatedBy: actorId },
      approvalRepo,
      transaction,
    )
    await loanRepo.updateRequest(request, { payment_date: date, booking_status: 'pending', updated_by: actorId }, transaction)
    await settleBooking(deps, request, outcome, actorId, transaction)
  } else {
    await performBooking(deps, request, policy, date, actorId, transaction)
  }
  const after = (await loanRepo.findRequest(id, transaction))!
  return { success: true, status: after.status, booking_status: after.booking_status }
}

/** HR decides a booking that went to approval: the same endpoint as the request decision */
export const loanBookingDecisionUseCase = async (
  deps: TLoanSelfDeps,
  request: HrLoanRequest,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const entity = { entityType: LOAN_BOOKING_ENTITY, entityId: request.id, actorId, comment: input.comment }
  const outcome = input.decision === 'approve' ? await approveStep(entity, deps.approvalRepo, transaction) : await declineStep(entity, deps.approvalRepo, transaction)
  await settleBooking(deps, request, outcome, actorId, transaction)
  const after = (await deps.loanRepo.findRequest(request.id, transaction))!
  return { success: true, status: after.status, booking_status: after.booking_status }
}

/** a booking that is waiting for approval can be withdrawn by HR */
export const loanBookingCancelUseCase = async (deps: TLoanSelfDeps, id: number, actorId: number, transaction: Transaction) => {
  const request = await deps.loanRepo.findRequest(id, transaction)
  if (!request) throw notFoundError('Loan request', id)
  if (request.booking_status !== 'pending') throw conflictError('This loan has no booking waiting for approval')
  await cancelApproval({ entityType: LOAN_BOOKING_ENTITY, entityId: id, actorId }, deps.approvalRepo, transaction)
  await deps.loanRepo.updateRequest(request, { booking_status: 'none', updated_by: actorId }, transaction)
  return { success: true }
}

// ---------- repayments ----------

/** the loan's balance and status follow its installments: nothing left to deduct completes the loan */
const refreshLoan = async ({ loanRepo }: TLoanSelfDeps, loanId: number, actorId: number, transaction: Transaction) => {
  const loan = await loanRepo.findRequest(loanId, transaction)
  if (!loan || loan.status !== 'booked') return
  const due = await loanRepo.dueTotalsOfLoan(loanId, transaction)
  await loanRepo.updateRequest(loan, { outstanding_balance: due.amount, ...(due.count === 0 ? { status: 'completed' as const } : {}), updated_by: actorId }, transaction)
}

export const loanScheduleUseCase = async ({ loanRepo }: TLoanSelfDeps, loanId: number, transaction: Transaction, employeeId?: number) => {
  const loan = await loanRepo.findRequest(loanId, transaction)
  // an employee only reaches their own loan
  if (!loan || (employeeId !== undefined && loan.employee_id !== employeeId)) throw notFoundError('Loan request', loanId)
  const rows = (await loanRepo.listRepaymentsOfLoan(loanId, transaction)).map(repaymentOut)
  return {
    loan_id: loanId,
    rows,
    totals: {
      // installments settled by an early lump sum are not part of what the employee pays any more
      installments: rows.filter((r) => r.status !== 'liquidated').length,
      paid: rows.filter((r) => r.status === 'paid').length,
      total: round2(rows.filter((r) => r.status !== 'liquidated').reduce((sum, r) => sum + r.amount, 0)),
      still_to_pay: round2(rows.filter((r) => r.status === 'due').reduce((sum, r) => sum + r.amount, 0)),
    },
  }
}

export const loanRepaymentListUseCase = async ({ loanRepo }: TLoanSelfDeps, filters: { page: number; pageSize: number; search?: string; month?: string; status?: string }, transaction: Transaction) => {
  if (filters.month && !MONTH.test(filters.month)) throw badRequestError('Month must look like 2027-01')
  const month = filters.month ? `${filters.month}-01` : undefined
  const { rows, count } = await loanRepo.listRepayments({ ...filters, month }, transaction)
  return {
    count,
    rows: rows.map((r) => ({
      ...repaymentOut(r),
      loan_id: r.loan_request_id,
      loan_code: codeOf(r.loan_request_id),
      policy: r.loan?.policy ? { id: r.loan.policy.id, name: r.loan.policy.name } : null,
      employee: r.employee ? { id: r.employee.id, code: r.employee.code, employee_name: r.employee.employee_name } : null,
    })),
  }
}

/** one installment was deducted (payroll took it, or it was paid another way) */
export const loanRepaymentPaidUseCase = async (deps: TLoanSelfDeps, id: number, input: PostApiV1HrmsLoansRepaymentsIdPaidBody, actorId: number, transaction: Transaction) => {
  const row = await deps.loanRepo.findRepayment(id, transaction)
  if (!row) throw notFoundError('Repayment', id)
  if (row.status === 'paid') throw conflictError('This installment is already paid')
  if (row.loan.status !== 'booked') throw badRequestError('Only the installments of a booked loan can be paid')
  const paidOn = input.paid_on ? dayjs(input.paid_on) : dayjs()
  if (!paidOn.isValid()) throw badRequestError('Paid on is not a date')
  await deps.loanRepo.updateRepayment(row, { status: 'paid', paid_on: paidOn.format('YYYY-MM-DD'), payroll_ref: input.payroll_ref?.trim() || null, updated_by: actorId }, transaction)
  await refreshLoan(deps, row.loan_request_id, actorId, transaction)
  return { success: true }
}

/** payroll of a month ran: every installment due that month is marked deducted */
export const loanDeductMonthUseCase = async (deps: TLoanSelfDeps, input: PostApiV1HrmsLoansRepaymentsDeductMonthBody, actorId: number, transaction: Transaction) => {
  if (!MONTH.test(String(input.month))) throw badRequestError('Month must look like 2027-01')
  const monthStart = dayjs(`${input.month}-01`)
  const month = monthStart.format('YYYY-MM-DD')
  const rows = await deps.loanRepo.listDueRepaymentsOfMonth(month, transaction)
  const loanIds = new Set<number>()
  let total = 0
  for (const row of rows) {
    await deps.loanRepo.updateRepayment(row, { status: 'paid', paid_on: dayjs().format('YYYY-MM-DD'), payroll_ref: input.payroll_ref?.trim() || `PAYROLL-${monthStart.format('YYYYMM')}`, updated_by: actorId }, transaction)
    loanIds.add(row.loan_request_id)
    total = round2(total + Number(row.amount))
  }
  for (const loanId of loanIds) await refreshLoan(deps, loanId, actorId, transaction)
  return { month: monthStart.format('YYYY-MM'), deducted: rows.length, loans: loanIds.size, total_amount: total, summary: rows.length ? `${rows.length} installments, ${kes(total)}` : 'Nothing was due in this month' }
}
