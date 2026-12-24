import { Op, Transaction } from 'sequelize'
import {
  SearchParams,
  TModelsArray,
  TModuleIncludedWithNested,
  TSort,
  TWhereClause,
} from '@/domain/types/globalTypes'
import { MySqlPayrollReportsRepoPort } from '@/application/port/mysql/mySqlPayrollReportsRepoPort'
import type { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import type { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import type { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import type { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import type { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { mySqlPayrollReportsDataRepository as payrollReportsData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlPayrollReportsDataRepository'
import { generateWhereClause } from 'test/utils/common'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'

/** Combine name search with `emp_doc_sponsor_id` from JSON `searchQuery`. */
function buildEmployeeWhereForPayrollReports(
  parsedSearch: SearchParams,
  employeeNameWhere: ReturnType<typeof generateWhereClause>,
): object | undefined {
  const raw = parsedSearch?.emp_doc_sponsor_id
  const sponsorFilter =
    raw != null && String(raw).trim() !== ''
      ? (() => {
          const n = Number(raw)
          return Number.isFinite(n) ? { emp_doc_sponsor_id: n } : undefined
        })()
      : undefined

  if (employeeNameWhere && sponsorFilter) {
    return { [Op.and]: [employeeNameWhere, sponsorFilter] }
  }
  if (employeeNameWhere) return employeeNameWhere
  if (sponsorFilter) return sponsorFilter
  return undefined
}

/** Nested under `Employee`; optional filter via `searchQuery.empOrganization` (org name), same as employee list. */
function buildPayrollEmployeeOrgInclude(parsedSearch: SearchParams) {
  const organizationWhereClause = generateWhereClause(
    'name',
    parsedSearch?.empOrganization,
  )
  return {
    model: payrollReportsData.organization,
    as: 'empOrganization',
    required: !!organizationWhereClause,
    attributes: ['id', 'name'],
    ...(organizationWhereClause && {
      where: organizationWhereClause,
    }),
  }
}

function extractEmpOrganization(
  emp: Record<string, unknown>,
): { id: number; name: string } | null {
  const orgRaw = emp.empOrganization as
    | {
        id?: unknown
        name?: unknown
        dataValues?: { id?: unknown; name?: unknown }
      }
    | undefined
  const org = orgRaw?.dataValues ?? orgRaw
  if (org != null && org.id != null) {
    return { id: Number(org.id), name: String(org.name ?? '') }
  }
  return null
}

// --- Types: NITA (statutory) vs Designation/Department cost (salary breakdown) ---

/** Nested employee + org on NITA rows (matches payroll include shape). */
export type PayrollNitaReportEmployeeNested = {
  id: number
  code: string | null
  employee_name: string
  is_active: number | null
  emp_doc_sponsor_id: number | null
  shif: string | null
  id_no: string | null
  kra_pin: string | null
  empOrganization: { id: number; name: string } | null
}

/** NITA remittance: `emp_payroll` columns + nested `employee` (identity/org from include only). */
export type PayrollNitaReportRow = {
  sr_no: number
  id: number
  employee_id: number
  nita: string | null
  effective_month: string | null
  employee: PayrollNitaReportEmployeeNested | null
}

/** Google Sheet "Designation cost": one row per designation with summed components. */
export type PayrollDesignationCostReportRow = {
  sr_no: number
  designation: string | null
  basic_salary: string | null
  car_benefit: string | null
  bonus: string | null
  cross_selling: string | null
  leave_payment: string | null
  nssf_tier_i: string | null
  nssf_tier_ii: string | null
  pension: string | null
  hl: string | null
  total: string | null
  effective_month: string | null
}

/** Same columns as designation cost, summed by department ("Same report for department"). */
export type PayrollDepartmentCostReportRow = {
  sr_no: number
  department: string | null
  basic_salary: string | null
  car_benefit: string | null
  bonus: string | null
  cross_selling: string | null
  leave_payment: string | null
  nssf_tier_i: string | null
  nssf_tier_ii: string | null
  pension: string | null
  hl: string | null
  total: string | null
  effective_month: string | null
}

export type PayrollCrossSellingBonusReportRow = {
  sr_no: number
  emp_id: number
  code: string | null
  emp_name: string
  emp_doc_sponsor_id: number | null
  empOrganization: { id: number; name: string } | null
  month: string | null
  cross_selling_amount: string | null
}

export type PayrollPayeReportRow = {
  pin: string | null
  name: string | null
  code: string | null
  emp_doc_sponsor_id: number | null
  empOrganization: { id: number; name: string } | null
  resident_status: string | null
  type_of_employees: string | null
  person_with_disability: string | null
  exception_cert: string | null
  total_a: string | null
  value_of_car: string | null
  value_for_meals: string | null
  non_cash: string | null
  type_of_housing: string | null
  other_benefits: string | null
  total: string | null
  shif: string | null
  nssf: string | null
  pension: string | null
  prmf: string | null
  mortga: string | null
  ahl: string | null
  relief: string | null
  insurance_relief: string | null
  paye: string | null
  effective_month: string | null
}

// --- Deduction reports (same query shape; different model + repo method) ---

/** BelongsTo `include` defaults to LEFT JOIN; INNER JOIN so rows without a matching employee (or org filter) are excluded. */
const DEDUCTION_REPORT_EMPLOYEE_REQUIRED = true

export const payrollCsrDeductionsReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'csrDeductionsReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpCsrDeductions[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'effective_date'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = Object.keys(payrollReportsData.empCsrDeductions.getAttributes())
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    as: 'employee',
    required: DEDUCTION_REPORT_EMPLOYEE_REQUIRED,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
    ],
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.csrDeductionsReport,
  ) as Promise<{ count: number; rows: EmpCsrDeductions[] }>
}

export const payrollHelbDeductionsReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'helbDeductionsReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpHelbDeductions[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'effective_date'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = Object.keys(payrollReportsData.empHelbDeductions.getAttributes())
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    as: 'employee',
    required: DEDUCTION_REPORT_EMPLOYEE_REQUIRED,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
    ],
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.helbDeductionsReport,
  ) as Promise<{ count: number; rows: EmpHelbDeductions[] }>
}

export const payrollHfclDeductionsReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'hfclDeductionsReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpHfclDeductions[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'effective_date'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = Object.keys(payrollReportsData.empHfclDeductions.getAttributes())
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    as: 'employee',
    required: DEDUCTION_REPORT_EMPLOYEE_REQUIRED,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
    ],
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.hfclDeductionsReport,
  ) as Promise<{ count: number; rows: EmpHfclDeductions[] }>
}

export const payrollWelfareDeductionsReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'welfareDeductionsReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpWelfareDeductions[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'effective_date'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = Object.keys(
    payrollReportsData.empWelfareDeductions.getAttributes(),
  )
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    as: 'employee',
    required: DEDUCTION_REPORT_EMPLOYEE_REQUIRED,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
    ],
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.welfareDeductionsReport,
  ) as Promise<{ count: number; rows: EmpWelfareDeductions[] }>
}

export const payrollMhasibuSaccoDeductionsReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'mhasibuSaccoDeductionsReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpMhasibuSaccoDeductions[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'effective_date'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = Object.keys(
    payrollReportsData.empMhasibuSaccoDeductions.getAttributes(),
  )
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    as: 'employee',
    required: DEDUCTION_REPORT_EMPLOYEE_REQUIRED,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
    ],
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.mhasibuSaccoDeductionsReport,
  ) as Promise<{ count: number; rows: EmpMhasibuSaccoDeductions[] }>
}

// --- emp_payroll reports (NSSF / SHIF / Pension / Bank) — raw Sequelize rows ---

const ATTRS_NSSF = [
  'id',
  'employee_id',
  'effective_month',
  'emp_nssf',
  'nssf_tire_one',
  'nssf_tire_two',
  'org_nssf',
]

export const payrollNssfReportUseCase = (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'nssfPayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpPayRoll[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_NSSF]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
      'nssf',
    ],
    as: 'employee',
    required: employeeRequired,
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.nssfPayrollReport,
  ) as Promise<{ count: number; rows: EmpPayRoll[] }>
}

const ATTRS_SHIF = [
  'id',
  'employee_id',
  'effective_month',
  'emp_shif',
  'relief_shif',
  'org_housing',
]

export const payrollShifReportUseCase = (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'shifPayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpPayRoll[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_SHIF]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
      'shif',
    ],
    as: 'employee',
    required: employeeRequired,
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.shifPayrollReport,
  ) as Promise<{ count: number; rows: EmpPayRoll[] }>
}

const ATTRS_PENSION = [
  'id',
  'employee_id',
  'effective_month',
  'pension',
  'emp_pension',
  'org_pension',
]

export const payrollPensionReportUseCase = (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'pensionPayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpPayRoll[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_PENSION]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
      'pension_number',
    ],
    as: 'employee',
    required: employeeRequired,
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.pensionPayrollReport,
  ) as Promise<{ count: number; rows: EmpPayRoll[] }>
}

const ATTRS_BANK = ['id', 'employee_id', 'effective_month', 'net_salary']

export const payrollBankPayReportUseCase = (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'bankPayPayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: EmpPayRoll[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_BANK]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
      'emp_payment_method',
    ],
    as: 'employee',
    required: employeeRequired,
    ...(employeeWhereClause && { where: employeeWhereClause }),
    include: [
      buildPayrollEmployeeOrgInclude(parsedSearch),
      {
        model: payrollReportsData.employeeBankDetails,
        as: 'bankDetails',
        required: false,
        attributes: [
          'id',
          'account_no',
          'bank_branch',
          'bank_branch_code',
          'bank_id',
        ],
        include: [
          {
            model: payrollReportsData.mBanks,
            as: 'banks',
            attributes: ['id', 'name', 'code', 'swift_code'],
          },
        ],
      },
    ],
  })
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.bankPayPayrollReport,
  ) as Promise<{ count: number; rows: EmpPayRoll[] }>
}

// --- NITA (statutory) vs Designation / Department cost (spreadsheet breakdown) ---

/** NITA: identity + `emp_payroll.nita` column. */
const ATTRS_NITA = ['id', 'employee_id', 'effective_month', 'nita']

function mapEmpPayRollToNitaRow(
  row: EmpPayRoll,
  srNo: number,
): PayrollNitaReportRow {
  const plain = row.get({ plain: true }) as Record<string, unknown>
  const emp = (plain.employee ?? {}) as Record<string, unknown>
  const employeeNested: PayrollNitaReportEmployeeNested | null =
    emp.id != null
      ? {
          id: Number(emp.id),
          code: emp.code != null ? String(emp.code) : null,
          employee_name: String(emp.employee_name ?? ''),
          is_active: emp.is_active != null ? Number(emp.is_active) : null,
          emp_doc_sponsor_id:
            emp.emp_doc_sponsor_id != null
              ? Number(emp.emp_doc_sponsor_id)
              : null,
          shif: emp.shif != null ? String(emp.shif) : null,
          id_no: emp.national_id != null ? String(emp.national_id) : null,
          kra_pin: emp.kra_pin != null ? String(emp.kra_pin) : null,
          empOrganization: extractEmpOrganization(emp),
        }
      : null
  return {
    sr_no: srNo,
    id: Number(plain.id),
    employee_id: Number(plain.employee_id),
    nita: plain.nita != null ? String(plain.nita) : null,
    effective_month:
      plain.effective_month != null ? String(plain.effective_month) : null,
    employee: employeeNested,
  }
}

export const payrollNitaReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'nitaPayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: PayrollNitaReportRow[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_NITA]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'national_id',
      'kra_pin',
      'emp_doc_sponsor_id',
      'shif',
    ],
    as: 'employee',
    required: employeeRequired,
    ...(employeeWhereClause && { where: employeeWhereClause }),
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
  })
  const result = (await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.nitaPayrollReport,
  )) as { count: number; rows: EmpPayRoll[] }
  const baseSr = (page - 1) * pageSize
  return {
    count: result.count,
    rows: result.rows.map((r, i) => mapEmpPayRollToNitaRow(r, baseSr + i + 1)),
  }
}

const ATTRS_COST = [
  'id',
  'employee_id',
  'effective_month',
  'basic',
  'car_allowance',
  'bonus',
  'cross_selling_allowance',
  'nssf_tire_one',
  'nssf_tire_two',
  'pension',
  'emp_pension',
  'emp_housig',
  'gross_salary',
  'total_salary',
  'other_allowance',
  'unattended_salary',
]

function num(v: unknown): number {
  const n = parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : 0
}

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100)
}

type CostAgg = {
  basic: number
  car_benefit: number
  bonus: number
  cross_selling: number
  leave_payment: number
  nssf_tier_i: number
  nssf_tier_ii: number
  pension: number
  hl: number
  total: number
  effective_month: string | null
}

function addPlainToAgg(a: CostAgg, plain: Record<string, unknown>): CostAgg {
  const leave = num(plain.unattended_salary) || num(plain.other_allowance)
  const pens = num(plain.emp_pension) || num(plain.pension)
  const tot = num(plain.gross_salary) || num(plain.total_salary)
  const month =
    plain.effective_month != null ? String(plain.effective_month) : null
  return {
    basic: a.basic + num(plain.basic),
    car_benefit: a.car_benefit + num(plain.car_allowance),
    bonus: a.bonus + num(plain.bonus),
    cross_selling: a.cross_selling + num(plain.cross_selling_allowance),
    leave_payment: a.leave_payment + leave,
    nssf_tier_i: a.nssf_tier_i + num(plain.nssf_tire_one),
    nssf_tier_ii: a.nssf_tier_ii + num(plain.nssf_tire_two),
    pension: a.pension + pens,
    hl: a.hl + num(plain.emp_housig),
    total: a.total + tot,
    effective_month: a.effective_month ?? month,
  }
}

function emptyAgg(effectiveMonth: string | null): CostAgg {
  return {
    basic: 0,
    car_benefit: 0,
    bonus: 0,
    cross_selling: 0,
    leave_payment: 0,
    nssf_tier_i: 0,
    nssf_tier_ii: 0,
    pension: 0,
    hl: 0,
    total: 0,
    effective_month: effectiveMonth,
  }
}

function aggToDesignationRow(
  sr: number,
  designation: string | null,
  a: CostAgg,
): PayrollDesignationCostReportRow {
  return {
    sr_no: sr,
    designation,
    basic_salary: fmt(a.basic),
    car_benefit: fmt(a.car_benefit),
    bonus: fmt(a.bonus),
    cross_selling: fmt(a.cross_selling),
    leave_payment: fmt(a.leave_payment),
    nssf_tier_i: fmt(a.nssf_tier_i),
    nssf_tier_ii: fmt(a.nssf_tier_ii),
    pension: fmt(a.pension),
    hl: fmt(a.hl),
    total: fmt(a.total),
    effective_month: a.effective_month,
  }
}

function aggToDepartmentRow(
  sr: number,
  department: string | null,
  a: CostAgg,
): PayrollDepartmentCostReportRow {
  return {
    sr_no: sr,
    department,
    basic_salary: fmt(a.basic),
    car_benefit: fmt(a.car_benefit),
    bonus: fmt(a.bonus),
    cross_selling: fmt(a.cross_selling),
    leave_payment: fmt(a.leave_payment),
    nssf_tier_i: fmt(a.nssf_tier_i),
    nssf_tier_ii: fmt(a.nssf_tier_ii),
    pension: fmt(a.pension),
    hl: fmt(a.hl),
    total: fmt(a.total),
    effective_month: a.effective_month,
  }
}

/** Loads payroll lines in range (large page) then sums by designation — not NITA. */
export const payrollDesignationCostReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'designationCostPayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: PayrollDesignationCostReportRow[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_COST]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: ['id', 'emp_designation_id', 'emp_doc_sponsor_id'],
    as: 'employee',
    required: employeeRequired,
    ...(employeeWhereClause && { where: employeeWhereClause }),
    include: [
      {
        model: payrollReportsData.designation,
        as: 'empDesignation',
        attributes: ['id', 'name'],
      },
      buildPayrollEmployeeOrgInclude(parsedSearch),
    ],
  })
  const result = (await searchSortAndPaginate(
    parsedSearch,
    1,
    50000,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.designationCostPayrollReport,
  )) as { count: number; rows: EmpPayRoll[] }

  const byDesig = new Map<string, { label: string | null; agg: CostAgg }>()
  for (const r of result.rows) {
    const plain = r.get({ plain: true }) as Record<string, unknown>
    const emp = (plain.employee ?? {}) as Record<string, unknown>
    const des = emp.empDesignation as { id?: number; name?: string } | undefined
    const key = des?.id != null ? `d:${des.id}` : 'none'
    const label = des?.name != null ? String(des.name) : null
    let entry = byDesig.get(key)
    if (!entry) {
      entry = {
        label,
        agg: emptyAgg(
          plain.effective_month != null ? String(plain.effective_month) : null,
        ),
      }
      byDesig.set(key, entry)
    }
    entry.agg = addPlainToAgg(entry.agg, plain)
  }

  const rowsFull: PayrollDesignationCostReportRow[] = [...byDesig.values()].map(
    ({ label, agg }, i) => aggToDesignationRow(i + 1, label, agg),
  )
  const sliceStart = (page - 1) * pageSize
  const paged = rowsFull
    .slice(sliceStart, sliceStart + pageSize)
    .map((row, j) => ({ ...row, sr_no: sliceStart + j + 1 }))
  return { count: rowsFull.length, rows: paged }
}

/** Same column layout as designation cost, summed by department. */
export const payrollDepartmentCostReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'departmentCostPayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: PayrollDepartmentCostReportRow[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_COST]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: ['id', 'emp_department_id', 'emp_doc_sponsor_id'],
    as: 'employee',
    required: employeeRequired,
    ...(employeeWhereClause && { where: employeeWhereClause }),
    include: [
      {
        model: payrollReportsData.department,
        as: 'empDepartment',
        attributes: ['id', 'name'],
      },
      buildPayrollEmployeeOrgInclude(parsedSearch),
    ],
  })
  const result = (await searchSortAndPaginate(
    parsedSearch,
    1,
    50000,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.departmentCostPayrollReport,
  )) as { count: number; rows: EmpPayRoll[] }

  const byDept = new Map<string, CostAgg>()
  const deptNames = new Map<string, string | null>()
  for (const r of result.rows) {
    const plain = r.get({ plain: true }) as Record<string, unknown>
    const emp = (plain.employee ?? {}) as Record<string, unknown>
    const dep = emp.empDepartment as { id?: number; name?: string } | undefined
    const key = dep?.id != null ? `p:${dep.id}` : 'none'
    if (!deptNames.has(key)) {
      deptNames.set(key, dep?.name != null ? String(dep.name) : null)
    }
    const cur =
      byDept.get(key) ??
      emptyAgg(
        plain.effective_month != null ? String(plain.effective_month) : null,
      )
    byDept.set(key, addPlainToAgg(cur, plain))
  }

  const rowsFull: PayrollDepartmentCostReportRow[] = [...byDept.entries()].map(
    ([key, agg], i) =>
      aggToDepartmentRow(i + 1, deptNames.get(key) ?? null, agg),
  )
  const start = (page - 1) * pageSize
  const paged = rowsFull.slice(start, start + pageSize).map((row, j) => ({
    ...row,
    sr_no: start + j + 1,
  }))
  return { count: rowsFull.length, rows: paged }
}

const ATTRS_CROSS = [
  'id',
  'employee_id',
  'effective_month',
  'cross_selling_allowance',
]

function mapCrossSellingRow(
  row: EmpPayRoll,
  srNo: number,
): PayrollCrossSellingBonusReportRow {
  const plain = row.get({ plain: true }) as Record<string, unknown>
  const emp = (plain.employee ?? {}) as Record<string, unknown>
  return {
    sr_no: srNo,
    emp_id: Number(plain.employee_id),
    code: emp.code != null ? String(emp.code) : null,
    emp_name: String(emp.employee_name ?? ''),
    emp_doc_sponsor_id:
      emp.emp_doc_sponsor_id != null ? Number(emp.emp_doc_sponsor_id) : null,
    empOrganization: extractEmpOrganization(emp),
    month: plain.effective_month != null ? String(plain.effective_month) : null,
    cross_selling_amount:
      plain.cross_selling_allowance != null
        ? String(plain.cross_selling_allowance)
        : null,
  }
}

export const payrollCrossSellingBonusReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<
    MySqlPayrollReportsRepoPort,
    'crossSellingBonusPayrollReport'
  >,
  transaction: Transaction,
): Promise<{ count: number; rows: PayrollCrossSellingBonusReportRow[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_CROSS]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: [
      'id',
      'code',
      'employee_name',
      'is_active',
      'emp_doc_sponsor_id',
    ],
    as: 'employee',
    required: employeeRequired,
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  const result = (await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.crossSellingBonusPayrollReport,
  )) as { count: number; rows: EmpPayRoll[] }
  const baseSr = (page - 1) * pageSize
  return {
    count: result.count,
    rows: result.rows.map((r, i) => mapCrossSellingRow(r, baseSr + i + 1)),
  }
}

const ATTRS_PAYE = [
  'id',
  'employee_id',
  'effective_month',
  'gross_salary',
  'gross_taxable',
  'car_allowance',
  'other_allowance',
  'hra',
  'relief_housing',
  'emp_shif',
  'emp_nssf',
  'nssf_tire_one',
  'nssf_tire_two',
  'emp_pension',
  'pension',
  'tax_relief',
  'emp_paye',
]

function nssfTotalPlain(plain: Record<string, unknown>): string | null {
  const t1 = plain.nssf_tire_one
  const t2 = plain.nssf_tire_two
  const legacy = plain.emp_nssf
  if (t1 != null || t2 != null) {
    const a = t1 != null ? Number(t1) : 0
    const b = t2 != null ? Number(t2) : 0
    if (Number.isFinite(a) && Number.isFinite(b)) return String(a + b)
  }
  return legacy != null ? String(legacy) : null
}

function mapPayeRow(row: EmpPayRoll): PayrollPayeReportRow {
  const plain = row.get({ plain: true }) as Record<string, unknown>
  const emp = (plain.employee ?? {}) as Record<string, unknown>
  return {
    pin: emp.kra_pin != null ? String(emp.kra_pin) : null,
    name: emp.employee_name != null ? String(emp.employee_name) : null,
    code: emp.code != null ? String(emp.code) : null,
    emp_doc_sponsor_id:
      emp.emp_doc_sponsor_id != null ? Number(emp.emp_doc_sponsor_id) : null,
    empOrganization: extractEmpOrganization(emp),
    resident_status: null,
    type_of_employees: null,
    person_with_disability: null,
    exception_cert: null,
    total_a:
      plain.gross_taxable != null
        ? String(plain.gross_taxable)
        : plain.gross_salary != null
        ? String(plain.gross_salary)
        : null,
    value_of_car:
      plain.car_allowance != null ? String(plain.car_allowance) : null,
    value_for_meals: null,
    non_cash:
      plain.other_allowance != null ? String(plain.other_allowance) : null,
    type_of_housing:
      plain.relief_housing != null ? String(plain.relief_housing) : null,
    other_benefits:
      plain.hra != null
        ? String(plain.hra)
        : plain.other_allowance != null
        ? String(plain.other_allowance)
        : null,
    total: plain.gross_salary != null ? String(plain.gross_salary) : null,
    shif: plain.emp_shif != null ? String(plain.emp_shif) : null,
    nssf: nssfTotalPlain(plain),
    pension:
      plain.emp_pension != null
        ? String(plain.emp_pension)
        : plain.pension != null
        ? String(plain.pension)
        : null,
    prmf: null,
    mortga: null,
    ahl: null,
    relief: plain.tax_relief != null ? String(plain.tax_relief) : null,
    insurance_relief: null,
    paye: plain.emp_paye != null ? String(plain.emp_paye) : null,
    effective_month:
      plain.effective_month != null ? String(plain.effective_month) : null,
  }
}

export const payrollPayeReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  start_date: string,
  end_date: string,
  reportRepo: Pick<MySqlPayrollReportsRepoPort, 'payePayrollReport'>,
  transaction: Transaction,
): Promise<{ count: number; rows: PayrollPayeReportRow[] }> => {
  const whereClause: TWhereClause = { [Op.and]: [] }
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn)
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection as string)
  const updatedList: string[] = [...ATTRS_PAYE]
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  const employeeWhereClause = buildEmployeeWhereForPayrollReports(
    parsedSearch,
    generateWhereClause('employee_name', parsedSearch?.employeeName),
  )
  const employeeRequired = !!(
    employeeWhereClause || parsedSearch?.empOrganization
  )
  for (const item of models)
    include.push({ model: item, attributes: ['id', 'name'] })
  include.push({
    model: payrollReportsData.employee,
    attributes: [
      'id',
      'code',
      'employee_name',
      'kra_pin',
      'is_active',
      'emp_doc_sponsor_id',
    ],
    as: 'employee',
    required: employeeRequired,
    include: [buildPayrollEmployeeOrgInclude(parsedSearch)],
    ...(employeeWhereClause && { where: employeeWhereClause }),
  })
  const result = (await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    {},
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    reportRepo.payePayrollReport,
  )) as { count: number; rows: EmpPayRoll[] }
  return {
    count: result.count,
    rows: result.rows.map(mapPayeRow),
  }
}
