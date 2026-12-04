import { Transaction } from 'sequelize'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '@/application/services/bulkUpload/bulkUploadService'
import {
  TBulkUploadColumn,
  TBulkUploadFile,
  TBulkUploadRow,
} from '@/application/services/bulkUpload/bulkUploadTypes'
import { mySqlEmployeeCreateBulkRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeCreateBulkRepoPort'
import { EMPLOYEE_BULK_DATE_FORMATS } from './employeeBulkUploadUseCase'

/**
 * Bulk creation of employees (HRIS > Employees > Add employees by upload).
 * The employee's full name is ONE column (Employee Name): the employees table stores a single employee_name,
 * so there is no separate first name / middle name / surname.
 */
type TKey =
  | 'employee_name'
  | 'code'
  | 'gender'
  | 'phone'
  | 'email'
  | 'alternate_email'
  | 'job_role'
  | 'department'
  | 'join_date'
  | 'contract_type'
  | 'office'
  | 'dob'
  | 'marital_status'

export const EMPLOYEE_CREATE_BULK_TEMPLATE_FILE_NAME =
  'bulk-add-employee-template.csv'
const GENDERS = ['male', 'female', 'other'] as const
const CONTRACT_TYPES = ['permanent', 'temporary'] as const
const MARITAL = ['single', 'married', 'divorced', 'widowed', 'separated'] as const

export const EMPLOYEE_CREATE_BULK_COLUMNS: TBulkUploadColumn<TKey>[] = [
  {
    key: 'employee_name',
    header: 'Employee Name',
    aliases: ['Name', 'Full Name', 'Employee_Name'],
    required: true,
  },
  {
    key: 'code',
    header: 'Employee Code',
    aliases: ['Staff ID', 'Employee_Code'],
    required: true,
  },
  { key: 'gender', header: 'Gender (Male/Female/Other)', aliases: ['Gender'] },
  { key: 'phone', header: 'Phone Number', aliases: ['Phone'] },
  { key: 'email', header: 'Email' },
  { key: 'alternate_email', header: 'Alternate Email' },
  { key: 'job_role', header: 'Job Role', required: true },
  { key: 'department', header: 'Department' },
  {
    key: 'join_date',
    header: 'Employment Start Date (DD/MM/YYYY)',
    aliases: ['Employment Start Date'],
  },
  {
    key: 'contract_type',
    header: 'Contract Type (Permanent/Temporary)',
    aliases: ['Contract Type'],
  },
  { key: 'office', header: 'Office (Location/Branch)', aliases: ['Office'] },
  {
    key: 'dob',
    header: 'Date of Birth (DD/MM/YYYY)',
    aliases: ['Date of Birth'],
  },
  {
    key: 'marital_status',
    header: 'Marital Status (Single, Married, Divorced, Widowed, Separated)',
    aliases: ['Marital Status'],
  },
]

const header = (key: TKey) =>
  EMPLOYEE_CREATE_BULK_COLUMNS.find((c) => c.key === key)!.header
const norm = (v: string) => v.trim().toLowerCase()
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const employeeCreateBulkTemplateUseCase = () => ({
  fileName: EMPLOYEE_CREATE_BULK_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(EMPLOYEE_CREATE_BULK_COLUMNS),
})

export const employeeCreateBulkUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; createdBy?: number },
  repo: mySqlEmployeeCreateBulkRepoPort<Transaction>,
  transaction: Transaction,
) => {
  const rows = await parseBulkUploadFile(file, EMPLOYEE_CREATE_BULK_COLUMNS)

  const text = (r: TBulkUploadRow<TKey>, k: TKey) =>
    bulkCell.text(r.values[k], header(k))
  const codes = rows.map((r) => text(r, 'code')).filter(Boolean) as string[]
  const emails = rows.map((r) => text(r, 'email')).filter(Boolean) as string[]

  const [existing, jobRoles, departments, offices] =
    await Promise.all([
      repo.findExisting(codes, emails, transaction),
      repo.listJobRoles(transaction),
      repo.listDepartments(transaction),
      repo.listOffices(transaction),
    ])
  const takenCodes = new Set(existing.map((e) => norm(e.code ?? '')))
  const takenEmails = new Set(
    existing.map((e) => norm(e.emp_comm_business_email ?? '')),
  )
  const seenCodes = new Map<string, number>()
  const seenEmails = new Map<string, number>()
  for (const r of rows) {
    const c = text(r, 'code')
    const e = text(r, 'email')
    if (c) seenCodes.set(norm(c), (seenCodes.get(norm(c)) ?? 0) + 1)
    if (e) seenEmails.set(norm(e), (seenEmails.get(norm(e)) ?? 0) + 1)
  }

  const mapRow = async (row: TBulkUploadRow<TKey>) => {
    const { values } = row
    const name = bulkCell.text(values.employee_name, header('employee_name'), true)!
    const code = bulkCell.text(values.code, header('code'), true)!
    if (takenCodes.has(norm(code)) || seenCodes.get(norm(code))! > 1)
      throw new BulkUploadRowError(
        'Employee code already exists or is repeated in the file',
        header('code'),
        code,
      )

    const email = bulkCell.text(values.email, header('email'))
    if (email) {
      if (!EMAIL.test(email))
        throw new BulkUploadRowError('Email is not valid', header('email'), email)
      if (takenEmails.has(norm(email)) || seenEmails.get(norm(email))! > 1)
        throw new BulkUploadRowError(
          'Email already exists or is repeated in the file',
          header('email'),
          email,
        )
    }
    const altEmail = bulkCell.text(values.alternate_email, header('alternate_email'))
    if (altEmail && !EMAIL.test(altEmail))
      throw new BulkUploadRowError(
        'Alternate Email is not valid',
        header('alternate_email'),
        altEmail,
      )

    const jobRoleText = bulkCell.text(values.job_role, header('job_role'), true)!
    const jobRole = jobRoles.find((j) => norm(j.name) === norm(jobRoleText))
    if (!jobRole)
      throw new BulkUploadRowError('Job role not found', header('job_role'), jobRoleText)

    // The job role decides the designation; the department defaults to the job role's department
    let departmentId = jobRole.department_id
    const deptText = bulkCell.text(values.department, header('department'))
    if (deptText) {
      const dept = departments.find((d) => norm(d.name) === norm(deptText))
      if (!dept)
        throw new BulkUploadRowError('Department not found', header('department'), deptText)
      departmentId = dept.id
    }

    const data: Record<string, unknown> = {
      employee_name: name,
      code,
      job_role_id: jobRole.id,
      emp_designation_id: jobRole.designation_id,
      emp_department_id: departmentId,
      emp_comm_business_email: email ?? undefined,
      emp_comm_personal_email: altEmail ?? undefined,
      emp_comm_tel_number: bulkCell.text(values.phone, header('phone')) ?? undefined,
      emp_join_date:
        bulkCell.date(values.join_date, header('join_date'), EMPLOYEE_BULK_DATE_FORMATS) ??
        undefined,
      emp_per_dob:
        bulkCell.date(values.dob, header('dob'), EMPLOYEE_BULK_DATE_FORMATS) ?? undefined,
      emp_per_gender:
        bulkCell.enum(values.gender, header('gender'), GENDERS) ?? undefined,
      emp_contract_type:
        bulkCell.enum(values.contract_type, header('contract_type'), CONTRACT_TYPES) ??
        undefined,
      marital_status:
        bulkCell.enum(values.marital_status, header('marital_status'), MARITAL) ??
        undefined,
      is_active: 1,
      created_by: options.createdBy,
    }

    const officeText = bulkCell.text(values.office, header('office'))
    if (officeText) {
      const office = offices.find((o) => norm(o.name) === norm(officeText))
      if (!office)
        throw new BulkUploadRowError('Office not found', header('office'), officeText)
      data.office_id = office.id
    }
    for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k]
    return data
  }

  return processBulkUpload({
    rows,
    mapRow,
    persistRow: ({ data }) => repo.createEmployee(data, transaction),
    dryRun: options.dryRun,
  })
}
