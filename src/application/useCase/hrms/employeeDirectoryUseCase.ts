import { Op, Transaction, WhereOptions } from 'sequelize'
import ExcelJS from 'exceljs'
import { mySqlEmployeeDirectoryRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDirectoryRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/**
 * HRIS employee directory and report (GET /hrms/employees, GET /hrms/employees/export).
 * Salary, identity numbers and bank details are never part of the list or the export.
 */
export type TEmployeeDirectoryQuery = {
  page?: number
  pageSize?: number
  search?: string
  department_id?: number
  designation_id?: number
  office_id?: number
  employment_status?: 'unconfirmed' | 'confirmed'
  emp_contract_type?: string
  /** 1 = active (default), 0 = exited / inactive, 'all' = both */
  is_active?: 0 | 1 | 'all'
  /** 1 = primary phone verified, 0 = not verified */
  phone_verified?: 0 | 1
}

export const DIRECTORY_DEFAULT_PAGE_SIZE = 10
export const DIRECTORY_MAX_PAGE_SIZE = 200
export const DIRECTORY_EXPORT_LIMIT = 5000

/** Builds the where clause of the directory filters (exported for unit tests) */
export const buildDirectoryWhere = (
  query: TEmployeeDirectoryQuery,
): WhereOptions => {
  const and: Record<string | symbol, unknown>[] = []

  const active = query.is_active === undefined ? 1 : query.is_active
  if (active !== 'all') and.push({ is_active: Number(active) })

  if (query.search?.trim()) {
    const like = `%${query.search.trim()}%`
    and.push({
      [Op.or]: [
        { employee_name: { [Op.like]: like } },
        { code: { [Op.like]: like } },
        { emp_comm_business_email: { [Op.like]: like } },
      ],
    })
  }
  if (query.department_id) and.push({ emp_department_id: query.department_id })
  if (query.designation_id)
    and.push({ emp_designation_id: query.designation_id })
  if (query.office_id) and.push({ office_id: query.office_id })
  if (query.employment_status)
    and.push({ employment_status: query.employment_status })
  if (query.emp_contract_type)
    and.push({ emp_contract_type: query.emp_contract_type })
  if (query.phone_verified !== undefined) {
    and.push({
      phone_verified_at:
        Number(query.phone_verified) === 1 ? { [Op.ne]: null } : null,
    })
  }
  return { [Op.and]: and }
}

/** Clamps paging input so a client can neither request page 0 nor the whole table */
export const normalisePaging = (page?: number, pageSize?: number) => {
  const wholePage = Math.floor(Number(page))
  const wholeSize = Math.floor(Number(pageSize))
  const safePage = wholePage > 0 ? wholePage : 1
  const safeSize =
    wholeSize > 0
      ? Math.min(DIRECTORY_MAX_PAGE_SIZE, wholeSize)
      : DIRECTORY_DEFAULT_PAGE_SIZE
  return {
    page: safePage,
    pageSize: safeSize,
    offset: (safePage - 1) * safeSize,
  }
}

const dateOnly = (value: Date | string | null | undefined) => {
  if (!value) return null
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10)
}

/** Flat row used by both the list response and the export */
export const toDirectoryRow = (employee: Employee) => ({
  id: employee.id,
  code: employee.code,
  employee_name: employee.employee_name,
  profile_image: employee.profile_image ?? null,
  department: employee.empDepartment?.name ?? null,
  designation: employee.empDesignation?.name ?? null,
  office: employee.office?.name ?? null,
  employment_status: employee.employment_status ?? null,
  confirmation_date: dateOnly(employee.confirmation_date),
  emp_join_date: dateOnly(employee.emp_join_date),
  emp_contract_type: employee.emp_contract_type ?? null,
  contract_start_date: dateOnly(employee.contract_start_date),
  contract_end_date: dateOnly(employee.contract_end_date),
  emp_comm_tel_number: employee.emp_comm_tel_number ?? null,
  emp_comm_business_email: employee.emp_comm_business_email ?? null,
  phone_verified: Boolean(employee.phone_verified_at),
  is_active: Number(employee.is_active) === 1 ? 1 : 0,
})

export const employeeDirectoryListUseCase = async (
  query: TEmployeeDirectoryQuery,
  repo: mySqlEmployeeDirectoryRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const paging = normalisePaging(query.page, query.pageSize)
  const { rows, count } = await repo.list(
    {
      where: buildDirectoryWhere(query),
      offset: paging.offset,
      limit: paging.pageSize,
    },
    transaction,
  )
  return {
    count,
    page: paging.page,
    pageSize: paging.pageSize,
    rows: rows.map(toDirectoryRow),
  }
}

export const DIRECTORY_EXPORT_COLUMNS = [
  { header: 'Staff ID', key: 'code', width: 14 },
  { header: 'Employee Name', key: 'employee_name', width: 30 },
  { header: 'Department', key: 'department', width: 24 },
  { header: 'Designation', key: 'designation', width: 26 },
  { header: 'Office', key: 'office', width: 18 },
  { header: 'Employment Status', key: 'employment_status', width: 18 },
  { header: 'Confirmation Date', key: 'confirmation_date', width: 16 },
  { header: 'Join Date', key: 'emp_join_date', width: 14 },
  { header: 'Contract Type', key: 'emp_contract_type', width: 14 },
  { header: 'Contract Start', key: 'contract_start_date', width: 14 },
  { header: 'Contract End', key: 'contract_end_date', width: 14 },
  { header: 'Phone', key: 'emp_comm_tel_number', width: 18 },
  { header: 'Phone Verified', key: 'phone_verified', width: 14 },
  { header: 'Business Email', key: 'emp_comm_business_email', width: 32 },
  { header: 'Active', key: 'is_active', width: 8 },
]

export const employeeDirectoryExportUseCase = async (
  query: TEmployeeDirectoryQuery,
  repo: mySqlEmployeeDirectoryRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const { rows } = await repo.list(
    {
      where: buildDirectoryWhere(query),
      offset: 0,
      limit: DIRECTORY_EXPORT_LIMIT,
    },
    transaction,
  )

  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Employees')
  sheet.columns = DIRECTORY_EXPORT_COLUMNS
  sheet.getRow(1).font = { bold: true }
  for (const employee of rows) {
    const row = toDirectoryRow(employee)
    sheet.addRow({
      ...row,
      phone_verified: row.phone_verified ? 'Yes' : 'No',
      is_active: row.is_active ? 'Yes' : 'No',
    })
  }
  return {
    fileName: 'employees.xlsx',
    buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    row_count: rows.length,
  }
}
