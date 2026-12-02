import dayjs from 'dayjs'
import { formatAmount } from './numberToWords'

/** `m_currency.id` for USD — dual-currency payslip when payroll `currency_id` is this value. */
export const PAYSLIP_DUAL_CURRENCY_ID = 1

export type PayslipCurrencyAmount = {
  kes: number | null
  foreign: number | null
}

export type PayslipLineItem = {
  label: string
  kes: number | null
  foreign: number | null
}

export type PayslipViewModel = {
  is_dual_currency: boolean
  foreign_currency_code: string | null
  exchange_rate: number | null
  employee: {
    name: string
    job_title: string
    employee_id: string
    pin: string
    shif: string
    nssf: string
    department: string
    payment_mode: string
    bank_name: string
    bank_branch: string
    bank_account: string
    payroll_month: string
    joining_date: string
  }
  organization: {
    logo_url: string
    name: string
    address_line: string
    phone: string
  }
  earnings: {
    basic_pay: PayslipCurrencyAmount
    additional: PayslipLineItem[]
    total_earnings: PayslipCurrencyAmount
  }
  deductions: {
    paye: PayslipCurrencyAmount
    nssf: PayslipCurrencyAmount
    housing_levy: PayslipCurrencyAmount
    shif: PayslipCurrencyAmount
    additional: PayslipLineItem[]
    total: PayslipCurrencyAmount
  }
  summary: {
    gross_pay: PayslipCurrencyAmount
    net_pay: PayslipCurrencyAmount
  }
  employer_contributions: {
    nssf: PayslipCurrencyAmount
    housing_levy: PayslipCurrencyAmount
  }
  other_information: {
    forex_rate_label: string | null
    housing_levy_relief: PayslipCurrencyAmount
    shif_relief: PayslipCurrencyAmount
    nssf_relief: PayslipCurrencyAmount
    tax_relief: PayslipCurrencyAmount
    gross_taxable: PayslipCurrencyAmount
  }
}

const roundMoney = (n: number): number => Math.round(n * 100) / 100

const toNumber = (value: unknown): number => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const formatKes = (value: number | null): string => {
  if (value == null) return ''
  return formatAmount(value, 2, 'en-US') || '0.00'
}

const formatForeign = (value: number | null): string => {
  if (value == null) return ''
  return formatAmount(value, 2, 'en-US') || '0.00'
}

function unwrap<T extends Record<string, unknown>>(row: unknown): T {
  if (!row || typeof row !== 'object') return {} as T
  const r = row as { dataValues?: T }
  return (r.dataValues ?? row) as T
}

function buildCurrencyAmount(
  kesValue: unknown,
  isDualCurrency: boolean,
  exchangeRate: number,
): PayslipCurrencyAmount {
  const kes = roundMoney(toNumber(kesValue))
  if (!isDualCurrency || exchangeRate <= 0) {
    return { kes, foreign: null }
  }
  return { kes, foreign: roundMoney(kes / exchangeRate) }
}

function additionalEarnings(data: Record<string, unknown>): PayslipLineItem[] {
  const items: { label: string; key: string }[] = [
    { label: 'Car Benefit', key: 'car_allowance' },
    { label: 'Cross Selling Allowance', key: 'cross_selling_allowance' },
    { label: 'House Rent Allowance', key: 'hra' },
    { label: 'Bonus', key: 'bonus' },
    { label: 'Other Allowance', key: 'other_allowance' },
  ]
  return items
    .map(({ label, key }) => ({ label, amount: toNumber(data[key]) }))
    .filter((item) => item.amount > 0)
    .map(({ label, amount }) => ({ label, kes: roundMoney(amount), foreign: null }))
}

function additionalDeductions(data: Record<string, unknown>): PayslipLineItem[] {
  const items: { label: string; key: string }[] = [
    { label: 'Staff Loan', key: 'loans' },
    { label: 'Salary Advance', key: 'advance' },
    { label: 'Other Deduction', key: 'other_deduction' },
    { label: 'Bank Charge', key: 'bank_charge' },
    { label: 'Occupational Pension', key: 'emp_pension' },
  ]
  return items
    .map(({ label, key }) => ({ label, amount: toNumber(data[key]) }))
    .filter((item) => item.amount > 0)
    .map(({ label, amount }) => ({ label, kes: roundMoney(amount), foreign: null }))
}

export function buildPayslipViewModel(payrollData: unknown): PayslipViewModel {
  const data = unwrap<Record<string, unknown>>(payrollData)
  const employee = unwrap<Record<string, unknown>>(data.employee)
  const designation = unwrap<Record<string, unknown>>(employee.empDesignation)
  const department = unwrap<Record<string, unknown>>(employee.empDepartment)
  const organization = unwrap<Record<string, unknown>>(employee.empOrganization)
  const bankDetailsRaw = employee.bankDetails
  const bankDetail = Array.isArray(bankDetailsRaw)
    ? unwrap<Record<string, unknown>>(bankDetailsRaw[0])
    : unwrap<Record<string, unknown>>(bankDetailsRaw)
  const bank = unwrap<Record<string, unknown>>(bankDetail.banks)

  const currencyId = toNumber(data.currency_id)
  const isDualCurrency = currencyId === PAYSLIP_DUAL_CURRENCY_ID
  const exchangeRate = toNumber(data.exchange_rate)

  const amt = (value: unknown) =>
    buildCurrencyAmount(value, isDualCurrency, exchangeRate)

  const additionalEarningRows = additionalEarnings(data).map((row) => ({
    ...row,
    foreign:
      isDualCurrency && exchangeRate > 0
        ? roundMoney(row.kes! / exchangeRate)
        : null,
  }))

  const additionalDeductionRows = additionalDeductions(data).map((row) => ({
    ...row,
    foreign:
      isDualCurrency && exchangeRate > 0
        ? roundMoney(row.kes! / exchangeRate)
        : null,
  }))

  const orgLogo = organization.org_logo
    ? `https://crmke.s3.af-south-1.amazonaws.com/${organization.org_logo}`
    : ''

  const addressParts = [
    organization.org_building_no,
    organization.org_road_no,
    organization.org_area,
  ]
    .filter((part) => part != null && String(part).trim() !== '')
    .map(String)

  const addressLine =
    addressParts.length > 0
      ? addressParts.join(', ')
      : 'Avocado Towers, Muthithi Road, Westlands, Kenya'

  const orgCountry = unwrap<Record<string, unknown>>(organization.org_country)
  const phone = organization.tel_no
    ? `+${orgCountry.std_code ?? '254'} ${organization.tel_no}`
    : '+254 728960963'

  const forexRateLabel =
    isDualCurrency && exchangeRate > 0
      ? `${formatKes(exchangeRate)} KES to 1.00 USD`
      : null

  return {
    is_dual_currency: isDualCurrency,
    foreign_currency_code: isDualCurrency ? 'USD' : null,
    exchange_rate: isDualCurrency && exchangeRate > 0 ? exchangeRate : null,
    employee: {
      name: String(employee.employee_name ?? ''),
      job_title: String(designation.name ?? ''),
      employee_id: String(employee.code ?? data.emp_code ?? ''),
      pin: String(employee.kra_pin ?? ''),
      shif: String(employee.shif ?? ''),
      nssf: String(employee.nssf ?? employee.pension_number ?? ''),
      department: String(department.name ?? ''),
      payment_mode: String(employee.emp_payment_method ?? ''),
      bank_name: String(bank.name ?? ''),
      bank_branch: String(bankDetail.bank_branch ?? ''),
      bank_account: String(bankDetail.account_no ?? ''),
      payroll_month: String(data.effective_month ?? ''),
      joining_date: employee.emp_join_date
        ? dayjs(String(employee.emp_join_date)).format('DD-MM-YYYY')
        : '',
    },
    organization: {
      logo_url: orgLogo,
      name: String(organization.name ?? 'Grant Thornton'),
      address_line: addressLine,
      phone,
    },
    earnings: {
      basic_pay: amt(data.basic),
      additional: additionalEarningRows,
      total_earnings: amt(data.gross_salary),
    },
    deductions: {
      paye: amt(data.emp_paye),
      nssf: amt(data.emp_nssf),
      housing_levy: amt(data.emp_housig),
      shif: amt(data.emp_shif),
      additional: additionalDeductionRows,
      total: amt(data.emp_total_deduction),
    },
    summary: {
      gross_pay: amt(data.gross_salary),
      net_pay: amt(data.net_salary),
    },
    employer_contributions: {
      nssf: amt(data.org_nssf),
      housing_levy: amt(data.org_housing),
    },
    other_information: {
      forex_rate_label: forexRateLabel,
      housing_levy_relief: amt(data.relief_housing),
      shif_relief: amt(data.relief_shif),
      nssf_relief: amt(data.relief_nssf),
      tax_relief: amt(data.tax_relief),
      gross_taxable: amt(data.gross_taxable),
    },
  }
}

function renderEarningsRows(rows: PayslipLineItem[]): string {
  if (!rows.length) return ''
  return rows
    .map(
      (row) => `<tr>
        <td>${row.label}</td>
        <td class="money">${formatKes(row.kes)}</td>
        <td class="money usd-col">${formatForeign(row.foreign)}</td>
      </tr>`,
    )
    .join('')
}

function renderDeductionRows(rows: PayslipLineItem[]): string {
  if (!rows.length) return ''
  return rows
    .map(
      (row) => `<tr>
        <td>${row.label}</td>
        <td class="money">${formatKes(row.kes)}</td>
        <td class="money usd-col">${formatForeign(row.foreign)}</td>
      </tr>`,
    )
    .join('')
}

function renderGrossNetSummaryRow(
  view: PayslipViewModel,
  isDualCurrency: boolean,
): string {
  const grossKes = formatKes(view.summary.gross_pay.kes)
  const grossUsd = formatForeign(view.summary.gross_pay.foreign)
  const netKes = formatKes(view.summary.net_pay.kes)
  const netUsd = formatForeign(view.summary.net_pay.foreign)
  const cellStyle =
    'padding:6px 8px; border-right:1px solid #000; text-align:right;'
  const labelStyle = 'padding:6px 8px; border-right:1px solid #000;'

  if (isDualCurrency) {
    return `<tr>
        <td style="${labelStyle}"><strong>Gross Pay</strong></td>
        <td style="${cellStyle}"><strong>${grossKes}</strong></td>
        <td class="usd-col" style="${cellStyle}"><strong>${grossUsd}</strong></td>
        <td style="${labelStyle}"><strong>Net Pay</strong></td>
        <td style="${cellStyle}"><strong>${netKes}</strong></td>
        <td class="usd-col" style="padding:6px 8px; text-align:right;"><strong>${netUsd}</strong></td>
      </tr>`
  }

  return `<tr>
        <td style="${labelStyle}"><strong>Gross Pay</strong></td>
        <td style="${cellStyle}"><strong>${grossKes}</strong></td>
        <td style="${labelStyle}"><strong>Net Pay</strong></td>
        <td style="padding:6px 8px; text-align:right;"><strong>${netKes}</strong></td>
      </tr>`
}

function addAmountPlaceholders(
  target: Record<string, string>,
  amount: PayslipCurrencyAmount,
  prefix: string,
  isDualCurrency: boolean,
): void {
  target[`{{${prefix}_kes}}`] = formatKes(amount.kes)
  target[`{{${prefix}_usd}}`] = isDualCurrency ? formatForeign(amount.foreign) : ''
}

/** Template placeholders for HTML PDF / email body. */
export function payslipViewModelToReplacements(
  view: PayslipViewModel,
): Record<string, string> {
  const dual = view.is_dual_currency
  const flat: Record<string, string> = {
    '{{org_logo_url}}': view.organization.logo_url,
    '{{organization_name}}': view.organization.name,
    '{{company_address_line}}': view.organization.address_line,
    '{{company_phone}}': view.organization.phone,
    '{{employee_name}}': view.employee.name,
    '{{job_title}}': view.employee.job_title,
    '{{employee_id}}': view.employee.employee_id,
    '{{pin}}': view.employee.pin,
    '{{shif}}': view.employee.shif,
    '{{nssf}}': view.employee.nssf,
    '{{department}}': view.employee.department,
    '{{payment_mode}}': view.employee.payment_mode,
    '{{bank_name}}': view.employee.bank_name,
    '{{bank_branch}}': view.employee.bank_branch,
    '{{bank_account}}': view.employee.bank_account,
    '{{payroll_month}}': view.employee.payroll_month,
    '{{joining_date}}': view.employee.joining_date,
    '{{usd_col_display}}': dual ? 'table-cell' : 'none',
    '{{money_column_width}}': dual ? '20%' : '35%',
    '{{usd_currency_header}}': dual ? view.foreign_currency_code ?? 'USD' : '',
    '{{forex_rate_label}}': view.other_information.forex_rate_label ?? '',
    '{{additional_earnings_rows}}': renderEarningsRows(view.earnings.additional),
    '{{additional_deduction_rows}}': renderDeductionRows(
      view.deductions.additional,
    ),
    '{{gross_net_summary_row}}': renderGrossNetSummaryRow(view, dual),
    '{{other_info_forex_kes}}': view.other_information.forex_rate_label
      ? formatKes(view.exchange_rate)
      : '',
    '{{other_info_forex_usd}}': dual ? '1.00' : '',
  }

  addAmountPlaceholders(flat, view.earnings.basic_pay, 'basic_pay', dual)
  addAmountPlaceholders(flat, view.deductions.paye, 'paye', dual)
  addAmountPlaceholders(flat, view.deductions.nssf, 'nssf', dual)
  addAmountPlaceholders(flat, view.deductions.housing_levy, 'housing_levy', dual)
  addAmountPlaceholders(flat, view.deductions.shif, 'shif', dual)
  addAmountPlaceholders(flat, view.deductions.total, 'total_deductions', dual)
  addAmountPlaceholders(flat, view.summary.gross_pay, 'gross_pay', dual)
  addAmountPlaceholders(flat, view.summary.net_pay, 'net_pay', dual)
  addAmountPlaceholders(flat, view.employer_contributions.nssf, 'org_nssf', dual)
  addAmountPlaceholders(
    flat,
    view.employer_contributions.housing_levy,
    'org_housing',
    dual,
  )
  addAmountPlaceholders(
    flat,
    view.other_information.housing_levy_relief,
    'relief_housing',
    dual,
  )
  addAmountPlaceholders(flat, view.other_information.shif_relief, 'relief_shif', dual)
  addAmountPlaceholders(flat, view.other_information.nssf_relief, 'relief_nssf', dual)
  addAmountPlaceholders(flat, view.other_information.tax_relief, 'tax_relief', dual)
  addAmountPlaceholders(
    flat,
    view.other_information.gross_taxable,
    'gross_taxable',
    dual,
  )

  flat['{{effective_month}}'] = view.employee.payroll_month
  flat['{{designation}}'] = view.employee.job_title
  flat['{{cpr_no}}'] = view.employee.pin
  flat['{{emp_payment_method}}'] = view.employee.payment_mode
  flat['{{gross_salary}}'] = formatKes(view.summary.gross_pay.kes)
  flat['{{total_deduction}}'] = formatKes(view.deductions.total.kes)
  flat['{{net_salary}}'] = formatKes(view.summary.net_pay.kes)
  flat['{{basic}}'] = formatKes(view.earnings.basic_pay.kes)

  return flat
}

export function applyPayslipReplacements(
  template: string,
  payrollData: unknown,
): string {
  const view = buildPayslipViewModel(payrollData)
  const replacements = payslipViewModelToReplacements(view)
  let html = template
  for (const [key, value] of Object.entries(replacements)) {
    html = html.replace(new RegExp(key.replace(/[{}]/g, '\\$&'), 'g'), value ?? '')
  }
  return html
}
