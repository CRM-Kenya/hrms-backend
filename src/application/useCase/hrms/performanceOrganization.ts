import { Transaction } from 'sequelize'
import { wrapInTransaction } from '@/infrastructure/orm/sqlize'
import { currentOrgScope } from '@/infrastructure/orm/sqlize/orgScope'
import { mySqlPerformanceOrganizationDataRepository as performanceOrganizationData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceOrganizationDataRepository'
import { adminOrganizationIds, isHrAdmin } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'

/*
 * Organizations of Performance records. A cycle or a company / department objective belongs to one organization
 * (organization_id); a record without one is shared by every organization (made before organizations were added).
 * HR sees the records of the organizations assigned to them, an employee those of their own organization.
 */
export const employeeOrganizationId = async (employeeId: number, transaction?: Transaction): Promise<number | null> => {
  const employee = await performanceOrganizationData.employee.findByPk(employeeId, { attributes: ['id', 'emp_doc_sponsor_id'], transaction })
  return employee?.emp_doc_sponsor_id ? Number(employee.emp_doc_sponsor_id) : null
}

/** does a record of that organization (empty = every organization) reach an employee of the organization? */
export const reachesOrganization = (recordOrganizationId: number | null | undefined, employeeOrganizationIdValue: number | null) =>
  !recordOrganizationId || (employeeOrganizationIdValue !== null && Number(recordOrganizationId) === employeeOrganizationIdValue)

/** the organizations whose records the signed-in person may see: an HR admin's assigned ones, an employee's own */
export const visibleOrganizationIds = async (actorId: number): Promise<number[]> => {
  const scope = currentOrgScope()
  if (scope) return scope.organizationIds
  return wrapInTransaction(async (transaction) => {
    if (await isHrAdmin(actorId, transaction)) return adminOrganizationIds(actorId, transaction)
    const own = await employeeOrganizationId(actorId, transaction)
    return own ? [own] : []
  })
}

/** the organizations the signed-in HR admin can pick for a new record (id and name) */
export const myOrganizationsUseCase = async (actorId: number) => {
  const ids = await visibleOrganizationIds(actorId)
  if (!ids.length) return []
  const rows = await performanceOrganizationData.organization.findAll({ where: { id: ids }, attributes: ['id', 'name'], order: [['name', 'ASC']] })
  return rows.map((o) => ({ id: o.id, name: o.name }))
}
