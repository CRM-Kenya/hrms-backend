import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Op, QueryTypes, Sequelize, Transaction } from 'sequelize'
import { sequelize } from '../../sqlize'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import { Employee } from '../../sqlize/models/Employee'
import { Currency } from '../../sqlize/models/Currency'
import { CurrencyExchangeRate } from '../../sqlize/models/CurrencyExchangeRate'
import { NssfFund } from '../../sqlize/models/NssfFund'
import { EmpFinalSettlement } from '../../sqlize/models/EmpFinalSettlement'
import {
  applyKenyaPayrollFieldsToEmployeeRow,
  EMP_PAYROLL_NITA_DEFAULT,
  normalizeNssfExchangeParentageToRate,
} from '@/application/utils/common/kenyaPayrollDeductions'
import { countPayrollWorkingDays, fetchHolidaySet } from './payrollWorkingDays'
import { MySqlEmployeePayrollReportRepoPort } from '@/application/port/mysql/mySqlEmployeePayrollReportRepoPort'

dayjs.extend(customParseFormat)

const PAYROLL_DEDUCTION_TABLES = [
  'emp_loans',
  'emp_other_deductions',
  'emp_csr_deductions',
  'emp_helb_deductions',
  'emp_welfare_deductions',
  'emp_hfcl_deductions',
  'emp_mhasibu_sacco_deductions',
  'emp_advances',
] as const

const DEDUCTION_ALIASES = [
  'total_loans',
  'total_other_deduction',
  'total_csr_deduction',
  'total_helb_deduction',
  'total_welfare_deduction',
  'total_hfcl_deduction',
  'total_MhasibuSacco_deduction',
  'total_advance',
] as const

const fetchDeductionTotalsByEmployee = async (
  effectiveMonth: string,
  transaction?: Transaction,
): Promise<Map<number, Record<string, number>>> => {
  const unionParts = PAYROLL_DEDUCTION_TABLES.map(
    (t, i) =>
      `SELECT employee_id, IFNULL(SUM(CAST(amount AS DECIMAL(15,2))), 0) as amt, ${i} as src FROM ${t} WHERE effective_month = ? GROUP BY employee_id`,
  ).join(' UNION ALL ')

  // B201 loans: the installments of this month's booked loans are the loan deduction (src 0 = total_loans)
  const loanPart = `SELECT employee_id, IFNULL(SUM(amount), 0) as amt, 0 as src FROM hr_loan_repayments WHERE due_month = ? AND status <> 'liquidated' GROUP BY employee_id`
  const monthStart = dayjs(effectiveMonth, 'MMM-YYYY').startOf('month').format('YYYY-MM-DD')

  const sumCases = DEDUCTION_ALIASES.map(
    (a, i) => `SUM(CASE WHEN src = ${i} THEN amt ELSE 0 END) as \`${a}\``,
  ).join(', ')

  const sql = `SELECT employee_id, ${sumCases} FROM (${unionParts} UNION ALL ${loanPart}) u GROUP BY employee_id`
  const replacements = [...PAYROLL_DEDUCTION_TABLES.map(() => effectiveMonth), monthStart]

  const rows = (await sequelize.query(sql, {
    replacements,
    transaction,
    type: QueryTypes.SELECT,
  })) as Record<string, unknown>[]

  const map = new Map<number, Record<string, number>>()
  for (const row of rows || []) {
    const empId = Number(row.employee_id)
    const rec: Record<string, number> = {}
    for (const a of DEDUCTION_ALIASES) {
      rec[a] = Number(row[a] ?? 0)
    }
    map.set(empId, rec)
  }
  return map
}

const fetchFinalSettlementsByEmployee = async (
  effectiveMonth: string,
  startDate: string,
  endDate: string,
  transaction?: Transaction,
): Promise<Map<number, Record<string, unknown>>> => {
  const settlements = await EmpFinalSettlement.findAll({
    where: {
      [Op.or]: [
        { effective_month: effectiveMonth },
        { last_working_day: { [Op.between]: [startDate, endDate] } },
      ],
    },
    order: [['id', 'DESC']],
    transaction,
  })

  const map = new Map<number, Record<string, unknown>>()
  for (const settlement of settlements) {
    const plain =
      typeof settlement.get === 'function'
        ? settlement.get({ plain: true })
        : ((settlement as unknown as { dataValues?: Record<string, unknown> })
            .dataValues ?? (settlement as unknown as Record<string, unknown>))
    const employeeId = Number(plain.employee_id)
    if (Number.isFinite(employeeId) && employeeId > 0 && !map.has(employeeId)) {
      map.set(employeeId, plain)
    }
  }

  return map
}


/** `m_currency.id` for USD in this deployment (salary_details use this for USD rows). */
const USD_CURRENCY_ID = 1

/**
 * Latest USD→KES rate from `currency_exchange_rates` (tries USD base → KES, then inverse).
 */
async function fetchUsdToKesRate(transaction?: Transaction): Promise<number> {
  const kes = await Currency.findOne({
    where: { currency_code: { [Op.in]: ['KES', 'KSH'] } },
    attributes: ['id'],
    transaction,
  })
  if (!kes?.id) return 1

  const direct = await CurrencyExchangeRate.findOne({
    where: { base_currency_id: USD_CURRENCY_ID, currency_id: kes.id },
    order: [['id', 'DESC']],
    transaction,
  })
  const d = direct?.exchange_rate != null ? Number(direct.exchange_rate) : NaN
  if (Number.isFinite(d) && d > 0) return d

  const inv = await CurrencyExchangeRate.findOne({
    where: { base_currency_id: kes.id, currency_id: USD_CURRENCY_ID },
    order: [['id', 'DESC']],
    transaction,
  })
  const r = inv?.exchange_rate != null ? Number(inv.exchange_rate) : NaN
  if (Number.isFinite(r) && r > 0) return 1 / r

  return 1
}

async function fetchNssfRateForEffectiveMonth(
  effectiveMonth: string,
  transaction?: Transaction,
): Promise<number> {
  const row = await NssfFund.findOne({
    where: { effective_month: effectiveMonth },
    order: [['id', 'DESC']],
    attributes: ['exchange_parentage'],
    transaction,
  })
  return normalizeNssfExchangeParentageToRate(row?.exchange_parentage)
}

/**
 * When salary is stored in USD, scale Employee gross/basic and salary detail line amounts to KES
 * so Kenya deductions and pension-from-details match `total_salary` (already converted in SQL).
 */
function applyUsdSalaryConversionToKesOnRow(
  row: Record<string, unknown>,
  usdToKesRate: number,
): void {
  const currencyId = Number(row.currency_id ?? 0)
  if (
    currencyId !== USD_CURRENCY_ID ||
    !Number.isFinite(usdToKesRate) ||
    usdToKesRate <= 0
  )
    return

  const mul = (v: unknown) =>
    Math.round((Number(v ?? 0) || 0) * usdToKesRate * 100) / 100

  row.emp_gross_salary = mul(row.emp_gross_salary)
  row.emp_basic_salary = mul(row.emp_basic_salary)

  const rawSd =
    (row as { salaryDetails?: unknown }).salaryDetails ??
    (row as { dataValues?: { salaryDetails?: unknown } }).dataValues
      ?.salaryDetails
  if (!Array.isArray(rawSd)) return

  for (const item of rawSd) {
    const dv =
      (item as { dataValues?: Record<string, unknown> }).dataValues ??
      (item as Record<string, unknown>)
    if (Number(dv.currency_id) === USD_CURRENCY_ID) {
      dv.amount = mul(dv.amount)
    }
  }
}

function prorateSalaryToPayrollPeriod(row: Record<string, unknown>): void {
  const periodWorkingDays = Number(row.total_working_days ?? 0) || 0
  const fullMonthWorkingDays = Number(row.full_month_working_days ?? 0) || 0
  if (fullMonthWorkingDays <= 0) return

  const factor = Math.min(1, Math.max(0, periodWorkingDays / fullMonthWorkingDays))
  const prorate = (value: unknown) =>
    Math.round(((Number(value ?? 0) || 0) * factor) * 100) / 100

  row.monthly_gross_salary = Number(row.emp_gross_salary ?? 0) || 0
  row.monthly_basic_salary = Number(row.emp_basic_salary ?? 0) || 0
  row.monthly_total_salary = Number(row.total_salary ?? 0) || 0
  row.salary_proration_factor = Math.round(factor * 10000) / 10000
  row.emp_gross_salary = prorate(row.emp_gross_salary)
  row.emp_basic_salary = prorate(row.emp_basic_salary)
  row.total_salary = prorate(row.total_salary)
  row.total_salary_details_excluding_car = prorate(
    row.total_salary_details_excluding_car,
  )

  const salaryDetails = row.salaryDetails
  if (!Array.isArray(salaryDetails)) return
  for (const item of salaryDetails) {
    const detail =
      (item as { dataValues?: Record<string, unknown> }).dataValues ??
      (item as Record<string, unknown>)
    detail.amount = prorate(detail.amount)
  }
}

function applyFinalSettlementPayrollToEmployeeRow(
  target: Record<string, unknown>,
  settlement: Record<string, unknown>,
  effectiveMonth: string,
): void {
  const n = (value: unknown) => Number(value ?? 0) || 0
  const s = (value: unknown, fallback = '') =>
    value == null || value === '' ? fallback : String(value)

  const basic = n(settlement.basic)
  const totalSalary = n(settlement.total_salary || settlement.gross_salary)
  const bonus = n(settlement.bonus)
  const crossSelling = n(settlement.cross_selling_allowance)
  const otherAllowance = n(settlement.other_allowance)
  const totalEarnings = totalSalary + bonus + crossSelling + otherAllowance

  target.is_final_settlement = 1
  target.final_settlement_id = settlement.id
  target.effectiveMonth = s(settlement.effective_month, effectiveMonth)
  target.code = s(settlement.emp_code, String(target.code ?? ''))

  if (n(settlement.designation_id) > 0) {
    target.emp_designation_id = n(settlement.designation_id)
  }
  if (n(settlement.department_id) > 0) {
    target.emp_department_id = n(settlement.department_id)
  }
  if (n(settlement.sponsor_id) > 0) {
    target.emp_doc_sponsor_id = n(settlement.sponsor_id)
  }

  target.emp_basic_salary = basic
  target.emp_gross_salary = n(settlement.gross_salary || settlement.total_salary)
  target.monthly_basic_salary = basic
  target.monthly_gross_salary = n(settlement.gross_salary || settlement.total_salary)
  target.monthly_total_salary = totalSalary
  target.total_salary = totalSalary
  target.total_salary_details_excluding_car = totalSalary

  target.total_bonus = bonus
  target.total_cross_selling_bonus = crossSelling
  target.total_other_allowance = otherAllowance
  target.total_other_deduction = n(settlement.other_deduction)
  target.total_advance = n(settlement.advance)
  target.total_loans = n(settlement.loans)
  target.total_csr_deduction = 0
  target.total_helb_deduction = 0
  target.total_welfare_deduction = 0
  target.total_hfcl_deduction = 0
  target.total_MhasibuSacco_deduction = 0

  target.kenya_bank_charges = n(settlement.bank_charge)
  target.nita = s(settlement.nita, EMP_PAYROLL_NITA_DEFAULT)
  target.kenya_nssf_employee_tier_one = n(settlement.nssf_tire_one)
  target.kenya_nssf_employee_tier_two = n(settlement.nssf_tire_two)
  target.kenya_nssf_employee = n(settlement.emp_nssf)
  target.kenya_nssf_employer = n(settlement.org_nssf || settlement.emp_nssf)
  target.kenya_nssf_total =
    n(target.kenya_nssf_employee) + n(target.kenya_nssf_employer)
  target.kenya_paye_payable = n(settlement.emp_paye)
  target.kenya_housing_levy_employee = n(settlement.emp_housig)
  target.kenya_housing_levy_employer = n(settlement.org_housing)
  target.kenya_shif_employee = n(settlement.emp_shif)
  target.kenya_pension_for_tax = n(settlement.pension)
  target.kenya_emp_pension = n(settlement.emp_pension)
  target.kenya_org_pension = n(settlement.org_pension)
  target.kenya_total_deductions = n(settlement.emp_total_deduction)
  target.kenya_tax_relief_monthly = n(settlement.tax_relief)
  target.kenya_taxable_income = n(settlement.gross_taxable)
  target.kenya_total_earnings = Math.round(totalEarnings * 100) / 100

  target.exchange_rate = n(settlement.exchange_rate) || target.exchange_rate
  target.currency_id =
    n(settlement.currency_id) > 0 ? n(settlement.currency_id) : target.currency_id
  target.total_working_days = n(settlement.total_working_days)
  target.total_leave_days = n(settlement.total_leave_balance)
  target.payable_days = n(settlement.total_working_days)
  target.absent_days = 0
  target.unattended_days = 0
  target.unattended_salary = 0
  target.net_salary = n(settlement.net_salary)
}

/**
 * Net pay: total earnings − (table deductions + PAYE + pension + NSSF + SHIF + housing + bank).
 * Bank charges only apply when total earnings are positive.
 */
function computeEmployeePayrollNetSalary(dv: Record<string, unknown>): number {
  const totalSalary = Number(dv.total_salary ?? 0) || 0
  const bonus = Number(dv.total_bonus ?? 0) || 0
  const crossSellingBonus = Number(dv.total_cross_selling_bonus ?? 0) || 0
  const otherAllowance = Number(dv.total_other_allowance ?? 0) || 0
  const totalEarnings = totalSalary + bonus + crossSellingBonus + otherAllowance

  if (totalEarnings <= 0) {
    dv.kenya_bank_charges = 0
  }

  let tableDeductions = 0
  for (const key of DEDUCTION_ALIASES) {
    tableDeductions += Number(dv[key] ?? 0) || 0
  }

  const paye = Number(dv.kenya_paye_payable ?? 0) || 0
  const pension = Number(dv.kenya_pension_for_tax ?? 0) || 0
  const nssf = Number(dv.kenya_nssf_employee ?? 0) || 0
  const shif = Number(dv.kenya_shif_employee ?? 0) || 0
  const housing = Number(dv.kenya_housing_levy_employee ?? 0) || 0
  const bankCharges = Number(dv.kenya_bank_charges ?? 0) || 0

  const statutoryDeductions =
    paye + pension + nssf + shif + housing + bankCharges
  const raw = totalEarnings - tableDeductions - statutoryDeductions
  const net = Math.round(raw * 100) / 100

  dv.kenya_total_earnings = Math.round(totalEarnings * 100) / 100
  dv.kenya_total_deductions =
    Math.round((tableDeductions + statutoryDeductions) * 100) / 100

  return net
}


type TPayrollAggregate = Record<string, number | null>

/**
 * Everything the report used to compute with ~20 correlated sub-selects per employee row
 * (bonus, salary lines, bank, timesheet days, leave days) — one grouped query each for the page's employees.
 */
const fetchPayrollAggregates = async (args: {
  employees: { id: number; join: string | null }[]
  effectiveMonth: string
  startDate: string
  endDate: string
  holidays: Set<string>
  workDays: number
  fullMonthWorkDays: number
  usdToKesRate: number
  transaction?: Transaction
}): Promise<Map<number, TPayrollAggregate & { primary_bank_id: number | null; currency_id: number | null }>> => {
  const { employees, effectiveMonth, startDate, endDate, holidays, transaction } = args
  const out = new Map<number, TPayrollAggregate & { primary_bank_id: number | null; currency_id: number | null }>()
  const ids = employees.map((e) => e.id)
  if (!ids.length) return out
  const q = <T>(sql: string, replacements: unknown[]) =>
    sequelize.query(sql, { replacements, transaction, type: QueryTypes.SELECT }) as Promise<T[]>

  const [allowances, salaryLines, banks, timesheetDays, plans, requests] = await Promise.all([
    q<{ employee_id: number; bonus: string; cross_selling: string; other: string }>(
      `SELECT employee_id,
        IFNULL(SUM(CASE WHEN allowance_type = 'Bonus' THEN amount ELSE 0 END), 0) AS bonus,
        IFNULL(SUM(CASE WHEN allowance_type = 'Cross Selling Bonus' THEN amount ELSE 0 END), 0) AS cross_selling,
        IFNULL(SUM(CASE WHEN allowance_type IS NULL OR (allowance_type <> 'Bonus' AND allowance_type <> 'Cross Selling Bonus') THEN amount ELSE 0 END), 0) AS other
       FROM emp_other_allowance WHERE effective_month = ? AND employee_id IN (?) GROUP BY employee_id`,
      [effectiveMonth, ids],
    ),
    q<{ emp_id: number; currency_id: number | null; amount: string; allowance: string | null; has_allowance: number }>(
      `SELECT esd.emp_id, esd.currency_id, esd.amount, ma.allowance, IF(ma.id IS NULL, 0, 1) AS has_allowance
       FROM ${CRM_SCHEMA}.employee_salary_details esd
       LEFT JOIN ${CRM_SCHEMA}.m_allowance ma ON ma.id = esd.allowance_id
       WHERE esd.emp_id IN (?) ORDER BY esd.id ASC`,
      [ids],
    ),
    q<{ employee_id: number; bank_id: number | null }>(
      `SELECT employee_id, bank_id FROM ${CRM_SCHEMA}.employee_bank_details WHERE employee_id IN (?) ORDER BY id ASC`,
      [ids],
    ),
    q<{ employee_id: number; d: string }>(
      `SELECT DISTINCT tp.employee_id, DATE_FORMAT(tpd.project_date, '%Y-%m-%d') AS d
       FROM ${CRM_SCHEMA}.ts_project_date tpd
       INNER JOIN ${CRM_SCHEMA}.timesheet_project tp ON tpd.timesheet_id = tp.id
       WHERE tp.status_id = '3' AND tpd.project_date BETWEEN ? AND ? AND tp.employee_id IN (?)`,
      [startDate, endDate, ids],
    ),
    q<{ emp_id: number; days: string; unpaid: string }>(
      `SELECT emp_id, IFNULL(SUM(leave_days), 0) AS days,
        IFNULL(SUM(CASE WHEN req_id = '4' THEN leave_days ELSE 0 END), 0) AS unpaid
       FROM leave_plans WHERE status_id = '3' AND from_date >= ? AND to_date <= ? AND emp_id IN (?) GROUP BY emp_id`,
      [startDate, endDate, ids],
    ),
    q<{ emp_id: number; days: string; unpaid: string }>(
      `SELECT emp_id, IFNULL(SUM(total_days), 0) AS days,
        IFNULL(SUM(CASE WHEN req_type_id = '4' THEN total_days ELSE 0 END), 0) AS unpaid
       FROM leave_request WHERE status_id = '3' AND from_date >= ? AND to_date <= ? AND emp_id IN (?) GROUP BY emp_id`,
      [startDate, endDate, ids],
    ),
  ])

  const by = <T extends { [k: string]: unknown }>(rows: T[], key: string) => {
    const m = new Map<number, T[]>()
    for (const r of rows) {
      const k = Number(r[key])
      const list = m.get(k)
      if (list) list.push(r)
      else m.set(k, [r])
    }
    return m
  }
  const allowanceBy = new Map(allowances.map((r) => [Number(r.employee_id), r]))
  const salaryBy = by(salaryLines, 'emp_id')
  const bankBy = by(banks, 'employee_id')
  const timesheetBy = by(timesheetDays, 'employee_id')
  const planBy = new Map(plans.map((r) => [Number(r.emp_id), r]))
  const requestBy = new Map(requests.map((r) => [Number(r.emp_id), r]))
  const n = (v: unknown) => Number(v ?? 0) || 0
  const rate = args.usdToKesRate
  const inKes = (currencyId: unknown, amount: unknown) =>
    Number(currencyId) === USD_CURRENCY_ID ? n(amount) * rate : n(amount)

  for (const e of employees) {
    const a = allowanceBy.get(e.id)
    const lines = salaryBy.get(e.id) ?? []
    const firstCurrency = lines[0]?.currency_id ?? null
    const totalSalary = lines.reduce((t, l) => t + inKes(l.currency_id, l.amount), 0)
    const excludingCar = lines.reduce(
      (t, l) =>
        l.has_allowance && String(l.allowance ?? '').trim().toLowerCase() !== 'car'
          ? t + inKes(l.currency_id, l.amount)
          : t,
      0,
    )

    const days = (timesheetBy.get(e.id) ?? []).map((r) => r.d).filter((d) => {
      const dow = dayjs(d).day()
      return dow !== 5 && dow !== 6 && !holidays.has(d)
    })
    const sheetDays = days.length
    const lowerBound = e.join && e.join > startDate ? e.join : startDate
    const workedDays = days.filter((d) => d >= lowerBound).length

    const p = planBy.get(e.id)
    const r = requestBy.get(e.id)
    const leaveDays = n(p?.days) + n(r?.days)
    const unpaidLeaveDays = n(p?.unpaid) + n(r?.unpaid)
    const paidLeave = leaveDays - unpaidLeaveDays

    out.set(e.id, {
      primary_bank_id: (bankBy.get(e.id)?.[0]?.bank_id as number | null | undefined) ?? null,
      total_bonus: n(a?.bonus),
      total_cross_selling_bonus: n(a?.cross_selling),
      total_other_allowance: n(a?.other),
      total_salary: totalSalary,
      currency_id: (firstCurrency as number | null) ?? null,
      exchange_rate: Number(firstCurrency) === USD_CURRENCY_ID ? rate : 1,
      total_salary_details_excluding_car: excludingCar,
      emp_worked_days: workedDays,
      total_leave_days: leaveDays,
      total_working_days: args.workDays,
      full_month_working_days: args.fullMonthWorkDays,
      total_unpaid_leave_days: unpaidLeaveDays,
      absent_days: args.workDays - paidLeave - sheetDays,
      payable_days: sheetDays - paidLeave,
      net_salary: 0,
    })
  }
  return out
}

export const MySqlEmployeePayrollReportRepository: MySqlEmployeePayrollReportRepoPort<Transaction> =
  {
    employeePayrollReport: async (options: any) => {
      const effectiveMonth = dayjs(options.end_date).format('MMM-YYYY')
      const fullMonthStart = dayjs(options.end_date)
        .startOf('month')
        .format('YYYY-MM-DD')
      const fullMonthEnd = dayjs(options.end_date)
        .endOf('month')
        .format('YYYY-MM-DD')
      const transaction = options.transaction

      const deductionMap = await fetchDeductionTotalsByEmployee(
        effectiveMonth,
        transaction,
      )
      const finalSettlementMap = await fetchFinalSettlementsByEmployee(
        effectiveMonth,
        options.start_date,
        options.end_date,
        transaction,
      )

      const nssfRate = await fetchNssfRateForEffectiveMonth(
        effectiveMonth,
        transaction,
      )

      const usdToKesRate = await fetchUsdToKesRate(transaction)
      const rateSql =
        Number.isFinite(usdToKesRate) && usdToKesRate > 0 ? usdToKesRate : 1

      const holidays = await fetchHolidaySet(
        dayjs(options.start_date).isBefore(fullMonthStart) ? options.start_date : fullMonthStart,
        dayjs(options.end_date).isAfter(fullMonthEnd) ? options.end_date : fullMonthEnd,
        transaction,
      )
      const workDays = countPayrollWorkingDays(options.start_date, options.end_date, holidays)
      const fullMonthWorkDays = countPayrollWorkingDays(fullMonthStart, fullMonthEnd, holidays)

      const employees = await Employee.findAndCountAll({
        ...options,
        where: {
          ...options.where,
          [Op.and]: [...(options.where?.[Op.and] || [])],
        },
        attributes: [
          'id',
          'employee_name',
          'emp_join_date',
          'emp_designation_id',
          'emp_department_id',
          'emp_contract_type',
          'emp_direct_supervisor_id',
          'emp_doc_sponsor_id',
          'is_active',
          'emp_comm_personal_email',
          'emp_comm_business_email',
          'emp_payment_method',
          'code',
          'emp_basic_salary',
          'emp_gross_salary',
          'kra_pin',
          'national_id',
          'shif',
          'pension_number',
          'mhasibu_sacco',
          'nssf',
          [Sequelize.literal(`'${effectiveMonth}'`), 'effectiveMonth'],
        ],
        distinct: true,
      })

      const aggregates = await fetchPayrollAggregates({
        employees: employees.rows.map((row) => ({
          id: Number(row.id),
          join: row.emp_join_date ? dayjs(row.emp_join_date).format('YYYY-MM-DD') : null,
        })),
        effectiveMonth,
        startDate: options.start_date,
        endDate: options.end_date,
        holidays,
        workDays,
        fullMonthWorkDays,
        usdToKesRate: rateSql,
        transaction,
      })
      for (const row of employees.rows) {
        const agg = aggregates.get(Number(row.id))
        if (agg) Object.assign(row.dataValues, agg)
      }

      const zeroDeductions = Object.fromEntries(
        DEDUCTION_ALIASES.map((a) => [a, 0]),
      ) as Record<string, number>
      for (const row of employees.rows) {
        const r = row as any
        const empId = r.id
        const d = deductionMap.get(empId) ?? zeroDeductions
        for (const a of DEDUCTION_ALIASES) {
          if (r.dataValues) r.dataValues[a] = d[a]
          else r[a] = d[a]
        }
        const target = (r.dataValues ?? r) as Record<string, unknown>
        const finalSettlement = finalSettlementMap.get(empId)
        if (finalSettlement) {
          applyFinalSettlementPayrollToEmployeeRow(
            target,
            finalSettlement,
            effectiveMonth,
          )
          continue
        }

        // unattended days: only when the employee joined inside the period (was a per-row SQL subquery)
        const joinDate = target.emp_join_date ? dayjs(target.emp_join_date as string) : null
        let unattendedDays = 0
        if (
          joinDate &&
          !joinDate.isBefore(dayjs(options.start_date), 'day') &&
          !joinDate.isAfter(dayjs(options.end_date), 'day')
        ) {
          unattendedDays =
            workDays -
            countPayrollWorkingDays(joinDate.format('YYYY-MM-DD'), options.end_date, holidays)
        }
        target.unattended_days = unattendedDays
        target.unattended_salary =
          workDays > 0 && target.emp_gross_salary != null
            ? ((Number(target.emp_gross_salary) || 0) * unattendedDays) / workDays
            : null

        applyUsdSalaryConversionToKesOnRow(target, usdToKesRate)
        if (options.prorate_salary_to_period) {
          prorateSalaryToPayrollPeriod(target)
        }
        const totalEarnings =
          (Number(target.total_salary ?? 0) || 0) +
          (Number(target.total_bonus ?? 0) || 0) +
          (Number(target.total_cross_selling_bonus ?? 0) || 0) +
          (Number(target.total_other_allowance ?? 0) || 0)
        target.kenya_total_earnings = Math.round(totalEarnings * 100) / 100
        applyKenyaPayrollFieldsToEmployeeRow(r, { nssfRate })
        ;(target as Record<string, unknown>).net_salary =
          computeEmployeePayrollNetSalary(target as Record<string, unknown>)
        ;(target as Record<string, unknown>).nita = EMP_PAYROLL_NITA_DEFAULT
      }
      return employees
    },
  }
