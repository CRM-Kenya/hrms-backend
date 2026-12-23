import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { HrLoanRequest } from '@/infrastructure/orm/sqlize/models/HrLoanRequest'
import { HrLoanRepayment } from '@/infrastructure/orm/sqlize/models/HrLoanRepayment'
import { codeOf, kes, notifyEmployee, round2, TLoanSelfDeps } from './loanCommon'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

// B201 Loan Management: early settlement of a booked loan, and the statement of an employee's loans

/** a month as 2027-01 (the month number 01 to 12) */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * What it costs to settle the loan in one go in the month: all the principal still owed, plus the interest of the installments
 * that are already due (the month itself and earlier). The interest of the months still to come is waived.
 */
export const liquidationAmounts = (rows: Pick<HrLoanRepayment, 'status' | 'principal' | 'interest' | 'due_month'>[], month: string) => {
  const due = rows.filter((r) => r.status === 'due')
  const principal = round2(due.reduce((sum, r) => sum + Number(r.principal), 0))
  const interest = round2(due.filter((r) => dayjs(r.due_month).format('YYYY-MM-DD') <= month).reduce((sum, r) => sum + Number(r.interest), 0))
  const waived = round2(due.filter((r) => dayjs(r.due_month).format('YYYY-MM-DD') > month).reduce((sum, r) => sum + Number(r.interest), 0))
  return { installments: due.length, principal, interest, waived_interest: waived, amount: round2(principal + interest), still_to_pay: round2(due.reduce((sum, r) => sum + Number(r.principal) + Number(r.interest), 0)) }
}

/** the loan, its due installments and the settlement month, after the rules every settlement follows */
const prepare = async ({ loanRepo }: TLoanSelfDeps, id: number, monthInput: string | undefined, transaction: Transaction, employeeId?: number) => {
  const loan = await loanRepo.findRequest(id, transaction)
  // an employee only reaches their own loan
  if (!loan || (employeeId !== undefined && loan.employee_id !== employeeId)) throw notFoundError('Loan request', id)
  if (loan.status !== 'booked') throw badRequestError('Only a booked loan can be settled early')
  if (loan.liquidated_at) throw conflictError('This loan is already settled early')
  const policy = await loanRepo.findPolicy(loan.policy_id, transaction)
  if (!policy?.can_liquidate) throw badRequestError('This loan policy does not allow early settlement')
  if (monthInput && !MONTH.test(monthInput)) throw badRequestError('Month must look like 2027-01')
  const thisMonth = dayjs().startOf('month')
  const month = monthInput ? dayjs(`${monthInput}-01`) : thisMonth
  if (month.isBefore(thisMonth)) throw badRequestError('The settlement month cannot be in the past')
  const rows = (await loanRepo.listRepaymentsOfLoan(id, transaction)).sort((a, b) => a.installment_no - b.installment_no)
  if (!rows.some((r) => r.status === 'due')) throw badRequestError('Nothing is left to settle on this loan')
  return { loan, rows, month: month.format('YYYY-MM-DD') }
}

/** the amount to settle the loan in the month (nothing is changed) */
export const loanLiquidationQuoteUseCase = async (deps: TLoanSelfDeps, id: number, monthInput: string | undefined, transaction: Transaction, employeeId?: number) => {
  const { loan, rows, month } = await prepare(deps, id, monthInput, transaction, employeeId)
  return { loan_id: loan.id, code: codeOf(loan.id), month: dayjs(month).format('YYYY-MM'), ...liquidationAmounts(rows, month) }
}

/**
 * The rest of the loan becomes one installment in the settlement month: the first installment still due takes the lump sum and the
 * other due ones are marked liquidated. Payroll then deducts it like any installment and the loan closes.
 */
export const loanLiquidateUseCase = async (deps: TLoanSelfDeps, id: number, monthInput: string | undefined, actorId: number, transaction: Transaction) => {
  const { loanRepo } = deps
  const { loan, rows, month } = await prepare(deps, id, monthInput, transaction)
  const quote = liquidationAmounts(rows, month)
  const due = rows.filter((r) => r.status === 'due')
  const [lump, ...rest] = due
  if (!lump) throw badRequestError('Nothing is left to settle on this loan')
  await loanRepo.updateRepayment(lump, { principal: quote.principal, interest: quote.interest, amount: quote.amount, due_month: month, balance_after: 0, updated_by: actorId }, transaction)
  for (const row of rest) await loanRepo.updateRepayment(row, { status: 'liquidated', payroll_ref: 'LIQUIDATED', updated_by: actorId }, transaction)
  await loanRepo.updateRequest(loan, { liquidated_at: new Date(), liquidation_amount: quote.amount, liquidated_by: actorId, outstanding_balance: quote.amount, updated_by: actorId }, transaction)
  await notifyEmployee(deps, 'loan.liquidated', loan, actorId, transaction, { '#Amount': kes(quote.amount), '#Month': dayjs(month).format('MMMM YYYY') })
  return { success: true, loan_id: id, month: dayjs(month).format('YYYY-MM'), ...quote, summary: `${kes(quote.amount)} in ${dayjs(month).format('MMMM YYYY')}` }
}

// ---------- statement ----------

type TStatementFilters = { from?: string; to?: string }

/** every booked or completed loan of the employee with its installments, what is paid and what is still owed */
export const loanStatementUseCase = async ({ loanRepo }: TLoanSelfDeps, employeeId: number, filters: TStatementFilters, transaction: Transaction) => {
  for (const month of [filters.from, filters.to]) if (month && !MONTH.test(month)) throw badRequestError('Month must look like 2027-01')
  if (filters.from && filters.to && filters.from > filters.to) throw badRequestError('The first month is after the last month')
  const employee = await loanRepo.findEmployeeForLoan(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  const requests = (await loanRepo.listRequestsOfEmployee(employeeId, { page: 1, pageSize: 200 }, transaction)).rows.filter((r: HrLoanRequest) => r.status === 'booked' || r.status === 'completed')
  const policies = new Map<number, string>()
  const loans = []
  for (const request of requests.sort((a, b) => a.id - b.id)) {
    if (!policies.has(request.policy_id)) policies.set(request.policy_id, (await loanRepo.findPolicy(request.policy_id, transaction))?.name ?? 'Removed policy')
    const all = (await loanRepo.listRepaymentsOfLoan(request.id, transaction)).sort((a, b) => a.installment_no - b.installment_no)
    const sum = (status: string) => round2(all.filter((r) => r.status === status).reduce((total, r) => total + Number(r.amount), 0))
    const shown = [...all].sort((a, b) => dayjs(a.due_month).valueOf() - dayjs(b.due_month).valueOf() || a.installment_no - b.installment_no).filter((r) => {
      const key = dayjs(r.due_month).format('YYYY-MM')
      return (!filters.from || key >= filters.from) && (!filters.to || key <= filters.to)
    })
    loans.push({
      id: request.id,
      code: codeOf(request.id),
      policy: policies.get(request.policy_id),
      status: request.status,
      amount: Number(request.amount),
      interest: Number(request.interest_amount),
      payment_date: request.payment_date,
      duration_months: request.duration_months,
      settled_early: Boolean(request.liquidated_at),
      settlement_amount: request.liquidation_amount === null ? null : Number(request.liquidation_amount),
      paid: sum('paid'),
      outstanding: sum('due'),
      installments: shown.map((r) => ({
        installment_no: r.installment_no,
        due_month: r.due_month,
        principal: Number(r.principal),
        interest: Number(r.interest),
        amount: Number(r.amount),
        balance_after: Number(r.balance_after),
        status: r.status,
        paid_on: r.paid_on,
      })),
    })
  }
  return {
    employee: { id: employee.id, name: employee.employee_name, code: employee.code },
    loans,
    totals: {
      loans: loans.length,
      borrowed: round2(loans.reduce((sum, l) => sum + l.amount, 0)),
      interest: round2(loans.reduce((sum, l) => sum + l.interest, 0)),
      paid: round2(loans.reduce((sum, l) => sum + l.paid, 0)),
      outstanding: round2(loans.reduce((sum, l) => sum + l.outstanding, 0)),
    },
  }
}
