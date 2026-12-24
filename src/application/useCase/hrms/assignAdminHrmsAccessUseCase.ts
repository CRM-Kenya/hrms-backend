import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TModelsArray, TWhereClause, TModuleIncluded, TSort } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsAdminAccessBody,
  PutApiV1HrmsAdminAccessAdminsEmployeeIdBody,
  PutApiV1HrmsAdminAccessIdBody,
} from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlAssignAdminHrmsAccessRepoPort } from '@/application/port/mysql/hrms/mySqlAssignAdminHrmsAccessRepoPort'
import { mySqlHrmsRoleRepoPort } from '@/application/port/mysql/hrms/mySqlHrmsRoleRepoPort'
import { mySqlAssignAdminHrmsAccessDataRepository as assignAdminHrmsAccessData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlAssignAdminHrmsAccessDataRepository'
import { badRequestError, notFoundError } from './employeeCommon'

const adminAccessInclude = (): TModuleIncluded<TModelsArray> => [
  { model: assignAdminHrmsAccessData.employee, as: 'employee', attributes: ['id', 'code', 'employee_name'] },
  { model: assignAdminHrmsAccessData.mHrmsRoles, as: 'role', attributes: ['id', 'name', 'description', 'is_active'] },
]

const ensureActiveRole = async (
  rolesId: number,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const role = await hrmsRoleRepo.getSingle(rolesId, [], transaction)
  if (!role || Number(role.is_active) !== 1) {
    throw new HttpError({
      statusCode: StatusCodes.BAD_REQUEST,
      message: { tag: 'HRMS role not found or inactive' },
      description: `HRMS role ${rolesId} not found or inactive`,
    })
  }
}

const ensureNotAlreadyAssigned = async (
  employeeId: number,
  rolesId: number,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'findByEmployeeAndRole'>,
  transaction: Transaction,
  excludeId?: number,
  organizationId: number | null = null,
) => {
  const existing = await adminAccessRepo.findByEmployeeAndRole(employeeId, rolesId, transaction, excludeId, organizationId)
  if (existing) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'This HRMS role is already assigned to the employee' },
      description: `Employee ${employeeId} already has HRMS role ${rolesId}`,
    })
  }
}

const ensureAccessExists = async (
  id: number,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
  include: TModuleIncluded<TModelsArray> = [],
) => {
  const access = await adminAccessRepo.getSingle(id, include, transaction)
  if (!access) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'HRMS admin access not found' },
      description: `HRMS admin access ${id} not found`,
    })
  }
  return access
}

export const assignAdminHrmsAccessCreateUseCase = async (
  input: PostApiV1HrmsAdminAccessBody,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'create' | 'findByEmployeeAndRole'>,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  await ensureActiveRole(input.roles_id, hrmsRoleRepo, transaction)
  await ensureNotAlreadyAssigned(input.employee_id, input.roles_id, adminAccessRepo, transaction, undefined, input.organization_id ?? null)
  const access = await adminAccessRepo.create(
    {
      employee_id: input.employee_id,
      organization_id: input.organization_id ?? null,
      roles_id: input.roles_id,
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: access.id }
}

export const assignAdminHrmsAccessEditUseCase = async (
  id: number,
  input: PutApiV1HrmsAdminAccessIdBody,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'edit' | 'getSingle' | 'findByEmployeeAndRole'>,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  await ensureAccessExists(id, adminAccessRepo, transaction)
  await ensureActiveRole(input.roles_id, hrmsRoleRepo, transaction)
  await ensureNotAlreadyAssigned(input.employee_id, input.roles_id, adminAccessRepo, transaction, id, input.organization_id ?? null)
  await adminAccessRepo.edit(
    id,
    {
      employee_id: input.employee_id,
      organization_id: input.organization_id ?? null,
      roles_id: input.roles_id,
      updated_by: input.updated_by,
    },
    transaction,
  )
  return { success: true }
}

export const assignAdminHrmsAccessListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  roles_id: string,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'list'>,
  transaction: Transaction,
) => {
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const whereClause: TWhereClause = { [Op.and]: [] }
  if (roles_id !== '' && roles_id !== undefined) {
    whereClause[Op.and].push({ roles_id: Number(roles_id) })
  }

  const updatedList: string[] = Object.keys(assignAdminHrmsAccessData.assignAdminHrmsAccess.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )

  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    adminAccessRepo,
    transaction,
    adminAccessInclude(),
    '',
    '',
    '',
    whereClause,
  )
}

export const getSingleAssignAdminHrmsAccessUseCase = async (
  id: number,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  return ensureAccessExists(id, adminAccessRepo, transaction, adminAccessInclude())
}

export const assignAdminHrmsAccessByEmployeeUseCase = async (
  employeeId: number,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'listByEmployee'>,
  transaction: Transaction,
) => {
  const include: TModuleIncluded<TModelsArray> = [
    { model: assignAdminHrmsAccessData.mHrmsRoles, as: 'role', attributes: ['id', 'name', 'description', 'is_active'] },
  ]
  return adminAccessRepo.listByEmployee(employeeId, include, transaction)
}

export const assignAdminHrmsAccessDeleteUseCase = async (
  id: number,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'delete' | 'getSingle'>,
  transaction: Transaction,
) => {
  await ensureAccessExists(id, adminAccessRepo, transaction)
  await adminAccessRepo.delete(id, transaction)
  return { success: true }
}

/* ---------- System Control (Settings > System Control > Admins): roles of an admin per company ---------- */

type TAdminRepo = mySqlAssignAdminHrmsAccessRepoPort<Transaction>

/** GET /hrms/admin-access/admins: one row per admin with the distinct names of their roles */
export const hrmsAdminListUseCase = async (
  query: { page: number; pageSize: number; search?: string },
  adminAccessRepo: Pick<TAdminRepo, 'listAllWithDetails'>,
  transaction: Transaction,
) => {
  const rows = await adminAccessRepo.listAllWithDetails(transaction)
  const admins = new Map<
    number,
    { employee_id: number; employee_name: string; code: string | null; email: string | null; is_active: number; roles: Set<string>; companies: Set<number> }
  >()
  rows.forEach((row) => {
    if (!row.employee) return
    const admin = admins.get(row.employee_id) ?? {
      employee_id: row.employee_id,
      employee_name: row.employee.employee_name,
      code: row.employee.code ?? null,
      email: row.employee.emp_comm_business_email ?? null,
      is_active: Number(row.employee.is_active ?? 1),
      roles: new Set<string>(),
      companies: new Set<number>(),
    }
    if (row.role?.name) admin.roles.add(row.role.name)
    if (row.organization_id) admin.companies.add(row.organization_id)
    admins.set(row.employee_id, admin)
  })

  const search = query.search?.trim().toLowerCase()
  const list = [...admins.values()]
    .filter((admin) => !search || [admin.employee_name, admin.code, admin.email].some((v) => v?.toLowerCase().includes(search)))
    .sort((a, b) => a.employee_name.localeCompare(b.employee_name))
    .map(({ roles, companies, ...admin }) => ({ ...admin, roles: [...roles].sort(), company_count: companies.size }))

  const start = (query.page - 1) * query.pageSize
  return { count: list.length, rows: list.slice(start, start + query.pageSize) }
}

/** GET /hrms/admin-access/admins/:employee_id: the admin and the role ids per company */
export const hrmsAdminDetailUseCase = async (
  employeeId: number,
  adminAccessRepo: Pick<TAdminRepo, 'listByEmployee'>,
  transaction: Transaction,
) => {
  const employee = await assignAdminHrmsAccessData.employee.findByPk(employeeId, {
    attributes: ['id', 'code', 'employee_name', 'emp_comm_business_email'],
    transaction,
  })
  if (!employee) throw notFoundError('Employee', employeeId)
  const rows = await adminAccessRepo.listByEmployee(employeeId, [], transaction)
  const byCompany = new Map<number, number[]>()
  rows.forEach((row) => {
    if (!row.organization_id) return
    byCompany.set(row.organization_id, [...(byCompany.get(row.organization_id) ?? []), row.roles_id])
  })
  return {
    employee,
    assignments: [...byCompany.entries()].map(([organization_id, role_ids]) => ({ organization_id, role_ids })),
  }
}

/** PUT /hrms/admin-access/admins/:employee_id: replaces every role of the admin (companies left out lose their roles) */
export const hrmsAdminSaveUseCase = async (
  employeeId: number,
  input: PutApiV1HrmsAdminAccessAdminsEmployeeIdBody,
  adminAccessRepo: Pick<TAdminRepo, 'replaceForEmployee'>,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'listActive'>,
  transaction: Transaction,
) => {
  const employee = await assignAdminHrmsAccessData.employee.findByPk(employeeId, { attributes: ['id', 'is_active'], transaction })
  if (!employee) throw notFoundError('Employee', employeeId)

  const pairs = new Map<string, { organization_id: number; roles_id: number }>()
  input.assignments.forEach((assignment) =>
    assignment.role_ids.forEach((roleId) =>
      pairs.set(`${assignment.organization_id}:${roleId}`, { organization_id: assignment.organization_id, roles_id: roleId }),
    ),
  )
  const rows = [...pairs.values()]

  const activeRoleIds = new Set((await hrmsRoleRepo.listActive(transaction)).map((role) => role.id))
  const unknownRole = rows.find((row) => !activeRoleIds.has(row.roles_id))
  if (unknownRole) throw badRequestError('HRMS role not found or inactive', `HRMS role ${unknownRole.roles_id} not found or inactive`)

  const companyIds = [...new Set(rows.map((row) => row.organization_id))]
  if (companyIds.length) {
    const found = await assignAdminHrmsAccessData.organization.count({ where: { id: { [Op.in]: companyIds } }, transaction })
    if (found !== companyIds.length) throw badRequestError('Company not found', 'One of the companies does not exist')
  }

  await adminAccessRepo.replaceForEmployee(employeeId, rows, input.created_by, transaction)
  return { success: true, roles: rows.length }
}

/** DELETE /hrms/admin-access/admins/:employee_id: removes every HRMS admin role of the employee */
export const hrmsAdminDeleteUseCase = async (
  employeeId: number,
  adminAccessRepo: Pick<TAdminRepo, 'deleteByEmployee'>,
  transaction: Transaction,
) => {
  const removed = await adminAccessRepo.deleteByEmployee(employeeId, transaction)
  if (!removed) throw notFoundError('HRMS admin', employeeId)
  return { success: true }
}

/**
 * POST /hrms/admin-access/admins/:employee_id/copy: copies the HRMS roles (per company) of one admin to other employees.
 * replace: the target keeps only the copied roles; merge: copied roles are added to the roles the target already has.
 */
export const hrmsAdminCopyUseCase = async (
  sourceEmployeeId: number,
  input: { target_employee_ids: number[]; mode: 'replace' | 'merge'; created_by?: number },
  adminAccessRepo: Pick<TAdminRepo, 'listByEmployee' | 'replaceForEmployee'>,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'listActive'>,
  transaction: Transaction,
) => {
  const targetIds = [...new Set(input.target_employee_ids)]
  if (targetIds.includes(sourceEmployeeId)) {
    throw badRequestError('The source admin cannot be a target', 'Source employee is in the target list')
  }
  const activeRoleIds = new Set((await hrmsRoleRepo.listActive(transaction)).map((role) => role.id))
  const copied = (await adminAccessRepo.listByEmployee(sourceEmployeeId, [], transaction))
    .filter((row) => row.organization_id && activeRoleIds.has(row.roles_id))
    .map((row) => ({ organization_id: row.organization_id as number, roles_id: row.roles_id }))
  if (!copied.length) throw badRequestError('This admin has no active HRMS role to copy', `Employee ${sourceEmployeeId} has no roles`)

  const targets = await assignAdminHrmsAccessData.employee.findAll({ attributes: ['id'], where: { id: { [Op.in]: targetIds }, is_active: 1 }, transaction })
  const missing = targetIds.filter((id) => !targets.some((target) => target.id === id))
  if (missing.length) throw badRequestError('Some employees were not found or are inactive', `Targets not found: ${missing.join(', ')}`)

  for (const targetId of targetIds) {
    const pairs = new Map(copied.map((row) => [`${row.organization_id}:${row.roles_id}`, row]))
    if (input.mode === 'merge') {
      const existing = await adminAccessRepo.listByEmployee(targetId, [], transaction)
      existing.forEach((row) => {
        if (row.organization_id) pairs.set(`${row.organization_id}:${row.roles_id}`, { organization_id: row.organization_id, roles_id: row.roles_id })
      })
    }
    await adminAccessRepo.replaceForEmployee(targetId, [...pairs.values()], input.created_by, transaction)
  }
  return { success: true, roles_copied: copied.length, employees: targetIds.length }
}
