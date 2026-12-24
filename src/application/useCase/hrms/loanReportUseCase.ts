import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlLoanRepoPort } from '@/application/port/mysql/hrms/mySqlLoanRepoPort'
import { badRequestError } from './employeeCommon'
import { round2 } from './loanCommon'

// B201 Loan Management: reports for HR (limited to the admin's organizations by the organization scope of the models)

export type TLoanReportDeps = { loanRepo: mySqlLoanRepoPort<Transaction> }

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/
/** a report's rows for the screen come a page at a time; an export asks for all of them (at most 5000) */
const EXPORT_LIMIT = 5000
const pageOf = (page: number, pageSize: number, all: boolean) => ({ page: all ? 1 : page, pageSize: all ? EXPORT_LIMIT : pageSize, paged: !all })
const monthStartOf = () => dayjs().startOf('month').format('YYYY-MM-DD')

/** the first day of a YYYY-MM month, or the default when none was asked */
const monthOrDefault = (value: string | undefined, fallback: dayjs.Dayjs) => {
  if (!value) return fallback.startOf('month')
  if (!MONTH.test(value)) throw badRequestError('Month must look like 2027-01')
  return dayjs(`${value}-01`)
}

/** the portfolio: what was lent, what came back, what is owed and what is late, with the status mix and the policies */
export const loanReportSummaryUseCase = async ({ loanRepo }: TLoanReportDeps, query: { from?: string; to?: string }, transaction: Transaction) => {
  const to = monthOrDefault(query.to, dayjs())
  const from = monthOrDefault(query.from, to.subtract(11, 'month'))
  if (from.isAfter(to)) throw badRequestError('The first month is after the last month')
  const [portfolio, repayments, statuses, policies, disbursements] = await Promise.all([
    loanRepo.portfolioTotals(transaction),
    loanRepo.repaymentTotals(monthStartOf(), transaction),
    loanRepo.requestTotalsByStatus(transaction),
    loanRepo.requestTotalsByPolicy(transaction),
    loanRepo.disbursementsByMonth(from.format('YYYY-MM-DD'), to.endOf('month').format('YYYY-MM-DD'), transaction),
  ])
  // every month of the range shows, with zero where nothing was paid out
  const byMonth = new Map(disbursements.map((d) => [d.month, d]))
  const months: { month: string; loans: number; amount: number }[] = []
  for (let m = from; !m.isAfter(to); m = m.add(1, 'month')) {
    const key = m.format('YYYY-MM')
    months.push({ month: key, loans: byMonth.get(key)?.loans ?? 0, amount: byMonth.get(key)?.amount ?? 0 })
  }
  const repaid = repayments.paid_amount
  const expected = round2(repayments.paid_amount + repayments.due_amount)
  return {
    widgets: {
      loans_paid_out: portfolio.loans,
      amount_paid_out: portfolio.amount,
      interest: portfolio.interest,
      outstanding: portfolio.outstanding,
      repaid,
      repaid_percent: expected ? round2((repaid / expected) * 100) : 0,
      overdue_amount: repayments.overdue_amount,
      overdue_installments: repayments.overdue_installments,
    },
    by_status: statuses,
    by_policy: policies.map((p) => ({ name: p.name ?? 'Removed policy', requests: p.requests, amount: p.amount })),
    disbursements: months,
  }
}

/** booked loans and where they stand: paid installments, what is owed and the next deduction */
export const loanReportOutstandingUseCase = async (
  { loanRepo }: TLoanReportDeps,
  query: { page: number; pageSize: number; search?: string; policy_id?: number; all?: boolean },
  transaction: Transaction,
) => {
  const { rows, count } = await loanRepo.listBookedLoans({ ...pageOf(query.page, query.pageSize, Boolean(query.all)), search: query.search, policy_id: query.policy_id }, transaction)
  const stats = new Map((await loanRepo.installmentStatsOfLoans(rows.map((r) => r.id), transaction)).map((s) => [s.loan_request_id, s]))
  return {
    count,
    rows: rows.map((r) => {
      const s = stats.get(r.id)
      return {
        id: r.id,
        employee: r.employee ? { id: r.employee.id, code: r.employee.code, employee_name: r.employee.employee_name } : null,
        policy: r.policy ? { id: r.policy.id, name: r.policy.name } : null,
        amount: Number(r.amount),
        interest_amount: Number(r.interest_amount),
        monthly_deduction: Number(r.monthly_deduction),
        duration_months: r.duration_months,
        payment_date: r.payment_date,
        paid_installments: s?.paid ?? 0,
        due_installments: s?.due ?? 0,
        next_due_month: s?.next_due_month ?? null,
        last_paid_on: s?.last_paid_on ?? null,
        outstanding_balance: Number(r.outstanding_balance),
      }
    }),
  }
}

/** loans with deductions that were due in an earlier month and are still unpaid, the oldest first */
export const loanReportOverdueUseCase = async (
  { loanRepo }: TLoanReportDeps,
  query: { page: number; pageSize: number; search?: string; all?: boolean },
  transaction: Transaction,
) => {
  const today = dayjs()
  const installments = await loanRepo.listOverdueInstallments(monthStartOf(), transaction)
  const byLoan = new Map<number, { loan: (typeof installments)[number]; months: number; amount: number; oldest: string }>()
  for (const i of installments) {
    const found = byLoan.get(i.loan_request_id)
    if (found) {
      found.months += 1
      found.amount = round2(found.amount + Number(i.amount))
    } else byLoan.set(i.loan_request_id, { loan: i, months: 1, amount: Number(i.amount), oldest: i.due_month })
  }
  const search = query.search?.trim().toLowerCase()
  const all = [...byLoan.values()]
    .filter((x) => !search || `${x.loan.employee?.employee_name ?? ''} ${x.loan.employee?.code ?? ''}`.toLowerCase().includes(search))
    .sort((a, b) => a.oldest.localeCompare(b.oldest))
    .map((x) => ({
      loan_id: x.loan.loan_request_id,
      employee: x.loan.employee ? { id: x.loan.employee.id, code: x.loan.employee.code, employee_name: x.loan.employee.employee_name } : null,
      policy: x.loan.loan?.policy ? { id: x.loan.loan.policy.id, name: x.loan.loan.policy.name } : null,
      overdue_installments: x.months,
      overdue_amount: x.amount,
      oldest_due_month: x.oldest,
      months_late: Math.max(1, today.startOf('month').diff(dayjs(x.oldest), 'month')),
    }))
  return { count: all.length, rows: query.all ? all.slice(0, EXPORT_LIMIT) : all.slice((query.page - 1) * query.pageSize, query.page * query.pageSize) }
}

/** month by month: what payroll should deduct and what it did */
export const loanReportCollectionsUseCase = async ({ loanRepo }: TLoanReportDeps, query: { from?: string; to?: string }, transaction: Transaction) => {
  const to = monthOrDefault(query.to, dayjs().add(5, 'month'))
  const from = monthOrDefault(query.from, dayjs().subtract(6, 'month'))
  if (from.isAfter(to)) throw badRequestError('The first month is after the last month')
  const rows = await loanRepo.collectionsByMonth(from.format('YYYY-MM-DD'), to.format('YYYY-MM-DD'), transaction)
  const byMonth = new Map(rows.map((r) => [dayjs(r.month).format('YYYY-MM'), r]))
  const months: { month: string; installments: number; paid_installments: number; expected: number; collected: number; outstanding: number }[] = []
  for (let m = from; !m.isAfter(to); m = m.add(1, 'month')) {
    const key = m.format('YYYY-MM')
    const r = byMonth.get(key)
    months.push({ month: key, installments: r?.installments ?? 0, paid_installments: r?.paid_installments ?? 0, expected: r?.expected ?? 0, collected: r?.collected ?? 0, outstanding: round2((r?.expected ?? 0) - (r?.collected ?? 0)) })
  }
  return { rows: months, totals: { expected: round2(months.reduce((s, r) => s + r.expected, 0)), collected: round2(months.reduce((s, r) => s + r.collected, 0)) } }
}
