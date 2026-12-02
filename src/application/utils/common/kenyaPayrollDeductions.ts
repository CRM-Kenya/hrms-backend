/**
 * Kenya payroll statutory calculations (KRA-aligned).
 * - NSSF: Tier I on pensionable gross; Tier II not applied in payroll (shown as 0).
 *   Rate from `m_nssf_fund.exchange_parentage` for the payroll month (fallback 6% if no row).
 * - SHIF / housing levy / occupational pension (PAYE insurance relief): % of amount on
 *   `employee_salary_details` lines whose allowance name is exactly `Basic` only.
 * - Employee NSSF + employee occupational pension combined cap Ksh 15,000 (pension amount passed
 *   into PAYE is already capped — see `buildKenyaPayrollReportFields`).
 * - Chargeable pay for PAYE: gross earnings minus employee NSSF, SHIF, housing levy, and the
 *   pension amount allowed for tax (full sum; no extra aggregate cap on top of those components).
 * - PAYE: progressive monthly bands; personal relief Ksh 2,400; PAYE rounded to whole shillings
 *   (client payslip convention).
 */

const NSSF_TIER1_CEILING = 9000
//const NSSF_TIER2_CEILING = 108_000

/** Max combined employee NSSF + employee occupational pension (KES). */
const NSSF_AND_EMP_PENSION_CAP = 15_000

/** Default NSSF rate when `m_nssf_fund` has no row for the month (6%). */
export const DEFAULT_NSSF_RATE = 0.06

const SHIF_RATE = 0.0275
const HOUSING_LEVY_RATE = 0.015

/** Occupational pension: % of salary-detail lines with allowance exactly `Basic` (see `applyKenyaPayrollFieldsToEmployeeRow`). */
export const OCCUPATIONAL_PENSION_RATE = 0.06

const PAYE_RELIEF_MONTHLY = 2400

const BANK_CHARGE_NON_GT = 75

/** `m_banks.id` — employees with this primary bank pay no payroll bank charge (same waiver idea as GT Bank name match). */
export const BANK_ID_EXEMPT_FROM_BANK_CHARGE = 24

/** NITA (KES) shown on payroll / employee payroll report — informational; not subtracted from `net_salary` here. */
export const EMP_PAYROLL_NITA_DEFAULT = '50'

/**
 * KRA monthly resident PAYE bands (widths sum to 800,000; balance taxed at 35%).
 * Thresholds: 24,000 | 32,333 | 500,000 | 800,000.
 */
const PAYE_BANDS: { width: number; rate: number }[] = [
  { width: 24_000, rate: 0.1 },
  { width: 8333, rate: 0.25 },
  { width: 467_667, rate: 0.3 },
  { width: 300_000, rate: 0.325 },
]

/** `m_nssf_fund.exchange_parentage`: 6 → 0.06, 0.06 → 0.06 */
export function normalizeNssfExchangeParentageToRate(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_NSSF_RATE
  if (n > 1) return Math.round((n / 100) * 1e6) / 1e6
  return n
}

export function computeKenyaNssfEmployeeTiersMonthly(
  grossPensionable: number,
  nssfRate: number = DEFAULT_NSSF_RATE,
): { nssf_tire_one: number; nssf_tire_two: number } {
  const rate = Number.isFinite(nssfRate) && nssfRate > 0 ? nssfRate : DEFAULT_NSSF_RATE
  const g = Math.max(0, grossPensionable)
  const tier1Base = Math.min(g, NSSF_TIER1_CEILING)
  // Tier II not included in payroll at this time (keep tier-two columns zero for reporting).
  // const tier2Base = Math.min(
  //   Math.max(g - NSSF_TIER1_CEILING, 0),
  //   NSSF_TIER1_CEILING,
  // )
  return {
    nssf_tire_one: roundMoney(tier1Base * rate),
    nssf_tire_two: 0,
  }
}

export function computeKenyaNssfEmployeeMonthly(
  grossPensionable: number,
  nssfRate: number = DEFAULT_NSSF_RATE,
): number {
  const { nssf_tire_one, nssf_tire_two } =
    computeKenyaNssfEmployeeTiersMonthly(grossPensionable, nssfRate)
  return roundMoney(nssf_tire_one + nssf_tire_two)
}

export function computeKenyaNssfEmployerMonthly(
  grossPensionable: number,
  nssfRate: number = DEFAULT_NSSF_RATE,
): number {
  return computeKenyaNssfEmployeeMonthly(grossPensionable, nssfRate)
}

export function computeKenyaShifFromBasic(basicMonthly: number): number {
  return roundMoney(Math.max(0, basicMonthly) * SHIF_RATE)
}

export function computeKenyaHousingLevyFromBasic(basicMonthly: number): {
  employee: number
  employer: number
} {
  const b = Math.max(0, basicMonthly)
  const e = roundMoney(b * HOUSING_LEVY_RATE)
  return { employee: e, employer: e }
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100
}

/** Whole-shilling rounding for PAYE (matches typical KRA / employer payslip presentation). */
function roundPayeWholeShilling(n: number): number {
  return Math.round(n)
}

/**
 * Monthly chargeable pay (taxable income) for PAYE: gross minus statutory items that reduce
 * the PAYE base — employee NSSF, SHIF, affordable housing levy, and occupational pension
 * counted for relief (already subject to NSSF+pension combined cap elsewhere).
 */
export function computeKenyaChargeableIncomeForPaye(
  grossEarnings: number,
  pensionContribution: number,
  nssfEmployee: number,
  shif: number,
  housingLevyEmployee: number,
): number {
  const g = Math.max(0, grossEarnings)
  const deductible = roundMoney(
    Math.max(0, pensionContribution) +
      Math.max(0, nssfEmployee) +
      Math.max(0, shif) +
      Math.max(0, housingLevyEmployee),
  )
  return roundMoney(Math.max(0, g - deductible))
}

export function computeKenyaPayeProgressiveBeforeRelief(taxableIncome: number): number {
  let remaining = Math.max(0, taxableIncome)
  let tax = 0
  for (const { width, rate } of PAYE_BANDS) {
    if (remaining <= 0) break
    const slice = Math.min(remaining, width)
    tax += slice * rate
    remaining -= slice
  }
  if (remaining > 0) tax += remaining * 0.35
  return roundMoney(tax)
}

export function computeKenyaPayeMonthly(
  grossEarnings: number,
  pensionContribution: number,
  nssfEmployee: number,
  shif: number,
  housingLevyEmployee: number,
): { taxableIncome: number; payeBeforeRelief: number; payePayable: number } {
  const taxableIncome = computeKenyaChargeableIncomeForPaye(
    grossEarnings,
    pensionContribution,
    nssfEmployee,
    shif,
    housingLevyEmployee,
  )
  const payeBeforeRelief = roundPayeWholeShilling(
    computeKenyaPayeProgressiveBeforeRelief(taxableIncome),
  )
  const payePayable = roundPayeWholeShilling(
    Math.max(0, payeBeforeRelief - PAYE_RELIEF_MONTHLY),
  )
  return { taxableIncome, payeBeforeRelief, payePayable }
}

export function isGtBankName(bankName: string | undefined | null): boolean {
  if (!bankName || typeof bankName !== 'string') return false
  const n = bankName.trim().toLowerCase()
  return n.includes('gt bank') || n === 'gtbank' || n.startsWith('gt ')
}

export function computeBankChargesKenya(
  isGtBank: boolean,
  primaryBankId?: number | null,
): number {
  if (isGtBank) return 0
  if (
    primaryBankId != null &&
    Number.isFinite(Number(primaryBankId)) &&
    Number(primaryBankId) === BANK_ID_EXEMPT_FROM_BANK_CHARGE
  ) {
    return 0
  }
  return BANK_CHARGE_NON_GT
}

export function sumPensionFromSalaryDetails(salaryDetails: unknown): number {
  if (!Array.isArray(salaryDetails)) return 0
  let sum = 0
  for (const row of salaryDetails) {
    const allowance = (row as { allowance?: { allowance?: string } })?.allowance?.allowance
    const amount = Number((row as { amount?: string | number })?.amount) || 0
    if (allowance && /pension/i.test(String(allowance))) sum += amount
  }
  return roundMoney(sum)
}

/** Sum amounts on salary detail lines whose `allowance.allowance` is exactly `Basic`. */
export function extractBasicAmountFromSalaryDetails(salaryDetails: unknown): number {
  if (!Array.isArray(salaryDetails)) return 0
  let sum = 0
  for (const row of salaryDetails) {
    const plain =
      row && typeof (row as any).get === 'function'
        ? (row as any).get({ plain: true })
        : (row as any)?.dataValues ?? row
    const allowance =
      (plain as { allowance?: { allowance?: string } })?.allowance?.allowance ??
      (plain as { allowance?: { dataValues?: { allowance?: string } } })?.allowance?.dataValues
        ?.allowance
    const amount = Number((plain as { amount?: string | number })?.amount) || 0
    if (allowance != null && String(allowance).trim() === 'Basic') sum += amount
  }
  return roundMoney(sum)
}

export function computeOccupationalPensionEmpOrg(basicMonthly: number): {
  empPension: number
  orgPension: number
} {
  const b = Math.max(0, basicMonthly)
  const emp = roundMoney(b * OCCUPATIONAL_PENSION_RATE)
  const org = roundMoney(b * OCCUPATIONAL_PENSION_RATE)
  return { empPension: emp, orgPension: org }
}

export type KenyaPayrollReportFields = {
  kenya_nssf_rate_applied: number
  kenya_nssf_employee_tier_one: number
  kenya_nssf_employee_tier_two: number
  kenya_nssf_employer_tier_one: number
  kenya_nssf_employer_tier_two: number
  kenya_nssf_employee: number
  kenya_nssf_employer: number
  kenya_nssf_total: number
  kenya_shif_employee: number
  kenya_housing_levy_employee: number
  kenya_housing_levy_employer: number
  kenya_pension_for_tax: number
  kenya_emp_pension: number
  kenya_org_pension: number
  kenya_taxable_income: number
  kenya_paye_before_relief: number
  kenya_paye_payable: number
  kenya_tax_relief_monthly: number
  kenya_bank_charges: number
  kenya_staff_welfare_fixed: number
}

export function buildKenyaPayrollReportFields(input: {
  grossMonthly: number
  payeGrossEarnings?: number
  basicMonthly: number
  pensionDeductibleMonthly?: number
  orgPensionMonthly?: number
  bankName?: string | null
  /** Primary `employee_bank_details.bank_id` when known. */
  primaryBankId?: number | null
  staffWelfareMonthly?: number
  nssfRate?: number
}): KenyaPayrollReportFields {
  const gross = Math.max(0, input.grossMonthly)
  const payeGross = Math.max(0, input.payeGrossEarnings ?? gross)
  const basic = Math.max(0, input.basicMonthly)
  const pension = Math.max(0, input.pensionDeductibleMonthly ?? 0)
  const orgPension = Math.max(0, input.orgPensionMonthly ?? 0)
  const nssfRate =
    input.nssfRate != null &&
    Number.isFinite(input.nssfRate) &&
    Number(input.nssfRate) > 0
      ? Number(input.nssfRate)
      : DEFAULT_NSSF_RATE

  const tiers = computeKenyaNssfEmployeeTiersMonthly(gross, nssfRate)
  const nssfEmployee = roundMoney(tiers.nssf_tire_one + tiers.nssf_tire_two)
  const nssfEmployer = nssfEmployee
  let pensionForTax = Math.max(0, pension)
  const nssfPensionCombined = nssfEmployee + pensionForTax
  if (nssfPensionCombined > NSSF_AND_EMP_PENSION_CAP) {
    pensionForTax = roundMoney(Math.max(0, NSSF_AND_EMP_PENSION_CAP - nssfEmployee))
  }
  const shif = computeKenyaShifFromBasic(basic)
  const { employee: hEmp, employer: hOrg } = computeKenyaHousingLevyFromBasic(basic)
  const { taxableIncome, payeBeforeRelief, payePayable } = computeKenyaPayeMonthly(
    payeGross,
    pensionForTax,
    nssfEmployee,
    shif,
    hEmp,
  )

  const gt = isGtBankName(input.bankName)
  const bankCharges = computeBankChargesKenya(gt, input.primaryBankId)
  const staffWelfare = roundMoney(Math.max(0, input.staffWelfareMonthly ?? 0))

  return {
    kenya_nssf_rate_applied: nssfRate,
    kenya_nssf_employee_tier_one: tiers.nssf_tire_one,
    kenya_nssf_employee_tier_two: tiers.nssf_tire_two,
    kenya_nssf_employer_tier_one: tiers.nssf_tire_one,
    kenya_nssf_employer_tier_two: tiers.nssf_tire_two,
    kenya_nssf_employee: nssfEmployee,
    kenya_nssf_employer: nssfEmployer,
    kenya_nssf_total: roundMoney(nssfEmployee + nssfEmployer),
    kenya_shif_employee: shif,
    kenya_housing_levy_employee: hEmp,
    kenya_housing_levy_employer: hOrg,
    kenya_pension_for_tax: pensionForTax,
    kenya_emp_pension: pensionForTax,
    kenya_org_pension: orgPension,
    kenya_taxable_income: taxableIncome,
    kenya_paye_before_relief: payeBeforeRelief,
    kenya_paye_payable: payePayable,
    kenya_tax_relief_monthly: PAYE_RELIEF_MONTHLY,
    kenya_bank_charges: bankCharges,
    kenya_staff_welfare_fixed: staffWelfare,
  }
}

function extractPrimaryBankId(row: unknown): number | undefined {
  const r = row as {
    primary_bank_id?: unknown
    dataValues?: { primary_bank_id?: unknown; bankDetails?: unknown }
    bankDetails?: unknown
  }
  const dv = r.dataValues ?? (row as Record<string, unknown>)
  const direct = dv.primary_bank_id ?? r.primary_bank_id
  if (direct != null && direct !== '') {
    const n = Number(direct)
    return Number.isFinite(n) ? n : undefined
  }
  const bd = dv.bankDetails ?? r.bankDetails
  const first = Array.isArray(bd) ? bd[0] : bd
  if (!first || typeof first !== 'object') return undefined
  const plain =
    'get' in first && typeof (first as { get?: unknown }).get === 'function'
      ? (first as { get: (o: { plain: boolean }) => unknown }).get({
          plain: true,
        })
      : (first as { dataValues?: { bank_id?: unknown }; bank_id?: unknown })
          .dataValues ?? first
  const bid = (plain as { bank_id?: unknown }).bank_id
  const n = Number(bid)
  return Number.isFinite(n) ? n : undefined
}

function extractPrimaryBankName(row: unknown): string | undefined {
  const r = row as {
    bankDetails?: unknown
    dataValues?: { bankDetails?: unknown }
  }
  const bd = r.dataValues?.bankDetails ?? r.bankDetails
  const first = Array.isArray(bd) ? bd[0] : bd
  if (!first || typeof first !== 'object') return undefined
  const fv = first as {
    banks?: { name?: string | null; dataValues?: { name?: string | null } }
    dataValues?: { banks?: { name?: string | null } }
  }
  const b = fv.banks ?? fv.dataValues?.banks
  if (!b || typeof b !== 'object') return undefined
  const name = (b as { name?: string; dataValues?: { name?: string } }).name
  const nameDv = (b as { dataValues?: { name?: string } }).dataValues?.name
  const s = name ?? nameDv
  return s != null && s !== '' ? String(s) : undefined
}

export function applyKenyaPayrollFieldsToEmployeeRow(
  row: {
    dataValues?: Record<string, unknown>
    emp_gross_salary?: unknown
    emp_basic_salary?: unknown
    bankDetails?: unknown
  },
  options?: { nssfRate?: number },
): void {
  const dv = row.dataValues ?? (row as Record<string, unknown>)
  const gross = Number(dv.emp_gross_salary ?? row.emp_gross_salary) || 0
  const payeGrossEarnings = Number(dv.kenya_total_earnings ?? gross) || 0
  const salaryDetails = dv.salaryDetails ?? (row as { salaryDetails?: unknown }).salaryDetails
  // SHIF, housing levy, occupational pension & PAYE insurance relief: only `allowance = 'Basic'` lines.
  const basicMonthlyStatutory = extractBasicAmountFromSalaryDetails(salaryDetails)
  const { empPension, orgPension } =
    computeOccupationalPensionEmpOrg(basicMonthlyStatutory)
  const staffWelfareFromTable =
    Number(dv.total_welfare_deduction ?? (row as { total_welfare_deduction?: unknown }).total_welfare_deduction) ||
    0

  const fields = buildKenyaPayrollReportFields({
    grossMonthly: gross,
    payeGrossEarnings,
    basicMonthly: basicMonthlyStatutory,
    pensionDeductibleMonthly: empPension,
    orgPensionMonthly: orgPension,
    bankName: extractPrimaryBankName(row),
    primaryBankId: extractPrimaryBankId(row),
    staffWelfareMonthly: staffWelfareFromTable,
    nssfRate: options?.nssfRate,
  })

  const target = row.dataValues ?? row
  Object.assign(target, fields)
}
