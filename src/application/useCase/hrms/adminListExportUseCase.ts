import dayjs from 'dayjs'
import { Op, QueryTypes, Transaction } from 'sequelize'
import { sequelize } from '@/infrastructure/orm/sqlize'
import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import EmployeeModuleAccess from '@/infrastructure/orm/sqlize/models/Employee_Module_Access'
import DesignationModuleAccess from '@/infrastructure/orm/sqlize/models/Designation_Module_Access'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { badRequestError } from './employeeCommon'

export const ADMIN_LIST_CSV_HEADERS = [
  'Employee Code (Staff ID)',
  'Full Name',
  'Roles',
  'Admin In',
  'Permissions',
  'Department',
  'Status',
  'Last Logon Date',
  'Created Date',
] as const

const FLAGS = [
  ['canView', 'view'],
  ['canCreate', 'create'],
  ['canUpdate', 'update'],
  ['canDelete', 'delete'],
  ['canApprove', 'approve'],
  ['canVerify', 'verify'],
  ['canExport', 'export'],
] as const
type TFlag = (typeof FLAGS)[number][0]
type TGrant = Partial<Record<TFlag, boolean | null>> & { moduleId: number | null }

const sortedUnique = (values: (string | null | undefined)[]) => [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b))
const dateTime = (value: Date | string | null | undefined) => (value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '')
const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`

/**
 * "Permissions" of an admin: the actions they have on each module, from their own module access and from the
 * access given to their job role or designation, e.g. "Leave Requests (view, approve), All modules (view)".
 */
const permissionText = (grants: TGrant[], moduleNames: Map<number, string>) => {
  const byModule = new Map<string, Set<string>>()
  grants.forEach((grant) => {
    const name = grant.moduleId ? moduleNames.get(grant.moduleId) ?? `Module ${grant.moduleId}` : 'All modules'
    const actions = byModule.get(name) ?? new Set<string>()
    FLAGS.forEach(([flag, label]) => grant[flag] && actions.add(label))
    byModule.set(name, actions)
  })
  return [...byModule.entries()]
    .filter(([, actions]) => actions.size)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, actions]) => `${name} (${FLAGS.map(([, label]) => label).filter((label) => actions.has(label)).join(', ')})`)
    .join(', ')
}

export type TAdminListRow = Record<(typeof ADMIN_LIST_CSV_HEADERS)[number], string>

/** One row per HRMS admin across every company; `search` narrows it by name, staff ID or e-mail like the Admins screen */
export const buildAdminListRows = async (search: string | undefined, transaction: Transaction): Promise<TAdminListRow[]> => {
  const assignments = await AssignAdminHrmsAccess.findAll({
    attributes: ['id', 'employee_id', 'organization_id', 'roles_id', 'created_at'],
    include: [
      {
        model: Employee,
        as: 'employee',
        attributes: ['id', 'code', 'employee_name', 'emp_comm_business_email', 'is_active', 'job_role_id', 'emp_designation_id'],
        include: [{ model: Department, as: 'empDepartment', attributes: ['id', 'name'], required: false }],
      },
      { model: MHrmsRoles, as: 'role', attributes: ['id', 'name'] },
      { model: Organization, as: 'organization', attributes: ['id', 'name'] },
    ],
    transaction,
  })

  const admins = new Map<number, { employee: Employee; roles: string[]; companies: string[]; created: Date | null }>()
  assignments.forEach((row) => {
    if (!row.employee) return
    const admin = admins.get(row.employee_id) ?? { employee: row.employee, roles: [], companies: [], created: null }
    if (row.role?.name) admin.roles.push(row.role.name)
    if (row.organization?.name) admin.companies.push(row.organization.name)
    // created date of the admin = their earliest assignment
    if (row.created_at && (!admin.created || row.created_at < admin.created)) admin.created = row.created_at
    admins.set(row.employee_id, admin)
  })

  const term = search?.trim().toLowerCase()
  const list = [...admins.values()]
    .filter(({ employee }) => !term || [employee.employee_name, employee.code, employee.emp_comm_business_email].some((v) => v?.toLowerCase().includes(term)))
    .sort((a, b) => a.employee.employee_name.localeCompare(b.employee.employee_name))
  const ids = list.map(({ employee }) => employee.id)
  if (!ids.length) return []

  const logons = await sequelize.query<{ employee_id: number; last_login: Date }>(
    `SELECT employee_id, MAX(login_time) AS last_login FROM \`${CRM_SCHEMA}\`.employee_login_log WHERE employee_id IN (:ids) GROUP BY employee_id`,
    { replacements: { ids }, type: QueryTypes.SELECT, transaction },
  )
  const lastLogin = new Map(logons.map((l) => [l.employee_id, l.last_login]))

  const own = await EmployeeModuleAccess.findAll({ where: { empId: { [Op.in]: ids }, isActive: 1 }, transaction })
  const jobRoleIds = list.map(({ employee }) => employee.job_role_id).filter((id): id is number => Boolean(id))
  const designationIds = list.map(({ employee }) => employee.emp_designation_id).filter((id): id is number => Boolean(id))
  const templates = await DesignationModuleAccess.findAll({
    where: { [Op.or]: [{ jobRoleId: { [Op.in]: jobRoleIds } }, { designationId: { [Op.in]: designationIds } }] },
    transaction,
  })
  const moduleIds = [...new Set([...own, ...templates].map((g) => g.moduleId).filter((id): id is number => Boolean(id)))]
  const modules = moduleIds.length ? await Module.findAll({ where: { id: { [Op.in]: moduleIds } }, attributes: ['id', 'name'], transaction }) : []
  const moduleNames = new Map(modules.map((m) => [m.id, m.name]))

  return list.map(({ employee, roles, companies, created }) => {
    const grants: TGrant[] = [
      ...own.filter((g) => g.empId === employee.id),
      ...templates.filter(
        (g) => (employee.job_role_id && g.jobRoleId === employee.job_role_id) || (employee.emp_designation_id && g.designationId === employee.emp_designation_id),
      ),
    ]
    return {
      'Employee Code (Staff ID)': employee.code ?? '',
      'Full Name': employee.employee_name,
      Roles: sortedUnique(roles).join(', '),
      'Admin In': sortedUnique(companies).join(', '),
      Permissions: permissionText(grants, moduleNames),
      Department: employee.empDepartment?.name ?? '',
      Status: Number(employee.is_active) ? 'Active' : 'Inactive',
      'Last Logon Date': dateTime(lastLogin.get(employee.id)),
      'Created Date': dateTime(created),
    }
  })
}

/** CSV with every field quoted and a BOM so Excel opens the UTF-8 text correctly */
export const adminListToCsv = (rows: TAdminListRow[]) =>
  `﻿${[ADMIN_LIST_CSV_HEADERS.map(csvCell).join(','), ...rows.map((row) => ADMIN_LIST_CSV_HEADERS.map((h) => csvCell(row[h])).join(','))].join('\r\n')}\r\n`

export const ADMIN_LIST_MAIL_SUBJECT = 'Admin List Export - Grant Thornton Kenya'

export const adminListMailHtml = (generatedAt: Date) => `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#333">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:40px 0"><tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:4px;padding:32px 40px">
      <tr><td style="font-size:13px;color:#555;padding-bottom:24px">Admin List Export - Grant Thornton Kenya</td></tr>
      <tr><td style="font-size:24px;font-weight:bold;color:#1f2d3d;padding-bottom:16px">Admin List Export</td></tr>
      <tr><td style="font-size:14px;line-height:22px;padding-bottom:12px">Hello,</td></tr>
      <tr><td style="font-size:14px;line-height:22px;padding-bottom:12px">Please find attached the list of admins across all subsidiaries.</td></tr>
      <tr><td style="font-size:14px;line-height:22px;padding-bottom:24px">The report includes each admin's staff ID, full name, roles, the subsidiaries they administer (Admin In), permissions, department, status, last logon date and created date.</td></tr>
      <tr><td style="border-top:1px solid #e3e6ee;padding-top:12px;font-size:12px;color:#777">Report generated on ${dayjs(generatedAt).format('MMMM D, YYYY [at] h:mm A')}</td></tr>
    </table>
  </td></tr></table>
</body></html>`

/** Rows and CSV of the admin list and the e-mail address of the employee who asked for it */
export const adminListExportUseCase = async (requesterId: number, search: string | undefined, transaction: Transaction) => {
  const requester = await Employee.findByPk(requesterId, { attributes: ['id', 'emp_comm_business_email'], transaction })
  const email = requester?.emp_comm_business_email?.trim()
  if (!email) throw badRequestError('Your profile has no business e-mail to send the report to', `Employee ${requesterId} has no business e-mail`)
  const rows = await buildAdminListRows(search, transaction)
  return { email, count: rows.length, csv: adminListToCsv(rows), generatedAt: new Date() }
}
