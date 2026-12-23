import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { env } from '@/infrastructure/env/env'
import { currentOrgScope } from '@/infrastructure/orm/sqlize/orgScope'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { mySqlOnboardingCommonDataRepository as onboardingCommonData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlOnboardingCommonDataRepository'
import { badRequestError } from '../employeeCommon'

/** B205 Onboarding and Confirmation: helpers shared by applicants, letters and confirmations */

export type TPaging = { page: number; pageSize: number; search?: string }
export const pageOf = ({ page, pageSize }: TPaging) => ({ offset: (page - 1) * pageSize, limit: pageSize })

/** the organizations of the signed-in HRMS admin, or null when the request is not organization scoped */
export const scopeOrganizationIds = (): number[] | null => currentOrgScope()?.organizationIds.map(Number) ?? null

/** where condition for a column that holds an organization: shared (null) or one of the admin's organizations */
export const organizationCondition = (column = 'organization_id'): WhereOptions => {
  const ids = scopeOrganizationIds()
  if (!ids) return {}
  return { [Op.or]: [{ [column]: null }, { [column]: { [Op.in]: ids.length ? ids : [0] } }] }
}

/** where condition on the employees table: employees of the admin's organizations */
export const employeeOrganizationCondition = (): WhereOptions => {
  const ids = scopeOrganizationIds()
  return ids ? { emp_doc_sponsor_id: { [Op.in]: ids.length ? ids : [0] } } : {}
}

export const designationInclude = { model: onboardingCommonData.designation, as: 'empDesignation', attributes: ['id', 'name'] }
export const departmentInclude = { model: onboardingCommonData.department, as: 'empDepartment', attributes: ['id', 'name'] }
export const EMPLOYEE_REF_ATTRIBUTES = ['id', 'code', 'employee_name', 'emp_designation_id', 'emp_department_id']

export const employeeRef = (e?: Employee | null) =>
  e
    ? {
        id: e.id,
        code: e.code ?? null,
        employee_name: e.employee_name,
        designation: e.empDesignation?.name ?? null,
        department: e.empDepartment?.name ?? null,
      }
    : null

export const ref = (row?: { id: number; name?: string | null } | null) => (row ? { id: row.id, name: row.name ?? '' } : null)

/** public URL of an S3 key saved by uploadFilesToS3 (full URLs are returned as they are) */
export const fileUrl = (key?: string | null) => {
  if (!key) return null
  if (/^https?:\/\//i.test(key)) return key
  return `https://${env.S3_BUCKET || 'crmke'}.s3.${env.S3_REGION || 'af-south-1'}.amazonaws.com/${key.replace(/^\/+/, '')}`
}

export const today = () => dayjs().format('YYYY-MM-DD')
export const letterDate = (value?: string | Date | null) => (value ? dayjs(value).format('D MMMM YYYY') : '')
export const money = (value?: number | string | null) =>
  value === null || value === undefined || value === '' ? '' : Number(value).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 0/1 from a body value ("1", "true", true, 1) */
export const flag = (value: unknown) => (['1', 'true', 'yes', 'on'].includes(String(value ?? '').trim().toLowerCase()) ? 1 : 0)

/** number from a body value, null when empty */
export const numberOrNull = (value: unknown, label: string) => {
  if (value === undefined || value === null || String(value).trim() === '') return null
  const n = Number(value)
  if (!Number.isFinite(n)) throw badRequestError(`${label} must be a number`)
  return n
}

export const unique = (ids: (number | null | undefined)[]) => [...new Set(ids.filter((id): id is number => Boolean(id)).map(Number))]

export const findEmployees = (ids: number[], transaction: Transaction) =>
  ids.length
    ? onboardingCommonData.employee.findAll({ where: { id: { [Op.in]: ids } }, attributes: EMPLOYEE_REF_ATTRIBUTES, include: [designationInclude, departmentInclude], transaction })
    : Promise.resolve([] as Employee[])
