import { Op, Transaction } from 'sequelize'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import EmployeeModuleAccess from '@/infrastructure/orm/sqlize/models/Employee_Module_Access'
import DesignationModuleAccess from '@/infrastructure/orm/sqlize/models/Designation_Module_Access'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/**
 * HR module of the permission registry (frontend MODULES.HR): view access = HRMS admin.
 * Same rule as the frontend useIsHrmsAdmin hook, so the API and the menus agree on who is HR.
 */
export const HR_MODULE_ID = 90

/** Admin Panel module of the permission registry (frontend MODULES.ADMIN_PANEL) */
export const ADMIN_PANEL_MODULE_ID = 91

export type TModuleAction = 'canView' | 'canCreate' | 'canUpdate' | 'canDelete' | 'canApprove' | 'canExport'

/** One action (view, create, update ...) on a permission-registry module, for the employee (or all modules) or the employee's job role / designation */
export const hasModuleAction = async (employeeId: number, moduleId: number, action: TModuleAction, transaction?: Transaction): Promise<boolean> => {
  if (!employeeId) return false
  const byEmployee = await EmployeeModuleAccess.count({
    where: { empId: employeeId, isActive: 1, [action]: true, [Op.or]: [{ moduleId }, { moduleId: null }] },
    transaction,
  })
  if (byEmployee) return true

  const employee = await Employee.findByPk(employeeId, { attributes: ['id', 'job_role_id', 'emp_designation_id'], raw: true, transaction })
  if (!employee?.job_role_id && !employee?.emp_designation_id) return false
  const byRole = await DesignationModuleAccess.count({
    where: {
      moduleId,
      [action]: true,
      [Op.or]: [
        ...(employee.job_role_id ? [{ jobRoleId: employee.job_role_id }] : []),
        ...(employee.emp_designation_id ? [{ designationId: employee.emp_designation_id }] : []),
      ],
    },
    transaction,
  })
  return byRole > 0
}

/** View access on a permission-registry module, for the employee (or all modules) or the employee's job role / designation */
export const hasModuleView = (employeeId: number, moduleId: number, transaction?: Transaction): Promise<boolean> =>
  hasModuleAction(employeeId, moduleId, 'canView', transaction)

/**
 * HRMS admin = assigned in System Control > HRMS admins, or view access on the HR module
 * for the employee (or all modules) or for the employee's job role / designation.
 */
export const isHrAdmin = async (employeeId: number, transaction: Transaction): Promise<boolean> => {
  if (!employeeId) return false
  if (await AssignAdminHrmsAccess.count({ where: { employee_id: employeeId }, transaction })) return true
  return hasModuleView(employeeId, HR_MODULE_ID, transaction)
}

/**
 * "Is this employee an HRMS admin, and for which organizations?" in as few database round trips as possible.
 * One read of the assignments answers both questions for an assigned admin (the usual HR user); only an employee
 * with no assignment goes on to the module/role check. The result is the same as isHrAdmin + adminOrganizationIds.
 * Every HR route runs this before its own work, and each round trip to the database costs time, so it reads
 * without opening a transaction.
 */
export const hrAdminAccess = async (employeeId: number, transaction?: Transaction): Promise<{ hrAdmin: boolean; organizationIds: number[] }> => {
  if (!employeeId) return { hrAdmin: false, organizationIds: [] }
  const assigned = await AssignAdminHrmsAccess.findAll({ where: { employee_id: employeeId }, attributes: ['organization_id'], raw: true, transaction })
  const organizationIds = [...new Set(assigned.map((r) => Number(r.organization_id)).filter((id) => id > 0))]
  if (assigned.length) return { hrAdmin: true, organizationIds }
  return { hrAdmin: await hasModuleView(employeeId, HR_MODULE_ID, transaction), organizationIds }
}

/** Settings > System Control (approval workflows, HRMS admins): HRMS admins and Admin Panel users, as on the frontend */
export const isSystemControlUser = async (employeeId: number, transaction: Transaction): Promise<boolean> =>
  (await isHrAdmin(employeeId, transaction)) || hasModuleView(employeeId, ADMIN_PANEL_MODULE_ID, transaction)

/** Active HRMS admins (fallback approvers of an approval step nobody can approve) */
export const listHrAdminIds = async (transaction: Transaction, organizationId?: number): Promise<number[]> => {
  // for one organization only the admins assigned to it count (module access has no organization)
  if (organizationId) {
    const rows = await AssignAdminHrmsAccess.findAll({ where: { organization_id: organizationId }, attributes: ['employee_id'], raw: true, transaction })
    return [...new Set(rows.map((r) => r.employee_id))]
  }
  const assigned = await AssignAdminHrmsAccess.findAll({ attributes: ['employee_id'], raw: true, transaction })
  const byEmployee = await EmployeeModuleAccess.findAll({
    where: { isActive: 1, canView: true, moduleId: HR_MODULE_ID },
    attributes: ['empId'],
    raw: true,
    transaction,
  })
  const roles = await DesignationModuleAccess.findAll({
    where: { moduleId: HR_MODULE_ID, canView: true },
    attributes: ['jobRoleId', 'designationId'],
    raw: true,
    transaction,
  })
  const jobRoleIds = roles.map((r) => r.jobRoleId).filter((id): id is number => Boolean(id))
  const designationIds = roles.map((r) => r.designationId).filter((id): id is number => Boolean(id))
  const byRole =
    jobRoleIds.length || designationIds.length
      ? await Employee.findAll({
          where: {
            is_active: 1,
            [Op.or]: [
              ...(jobRoleIds.length ? [{ job_role_id: { [Op.in]: jobRoleIds } }] : []),
              ...(designationIds.length ? [{ emp_designation_id: { [Op.in]: designationIds } }] : []),
            ],
          },
          attributes: ['id'],
          raw: true,
          transaction,
        })
      : []

  const ids = [
    ...assigned.map((a) => a.employee_id),
    ...byEmployee.map((e) => e.empId),
    ...byRole.map((e) => e.id),
  ].filter((id): id is number => Boolean(id))
  const unique = [...new Set(ids)]
  if (!unique.length) return []
  // only active employees can act on approvals
  const active = await Employee.findAll({ where: { id: { [Op.in]: unique }, is_active: 1 }, attributes: ['id'], raw: true, transaction })
  return active.map((e) => e.id)
}

/** Active employees reporting directly to the manager */
export const listDirectReportIds = async (managerId: number, transaction: Transaction): Promise<number[]> => {
  if (!managerId) return []
  const rows = await Employee.findAll({ where: { emp_direct_supervisor_name_id: managerId, is_active: 1 }, attributes: ['id'], raw: true, transaction })
  return rows.map((r) => r.id)
}

/** Access checks shared by the HRMS use cases */
export const hrAccessRepository = { isHrAdmin, listDirectReportIds }

/** the organizations System Control > HRMS admins assigned to the admin; none assigned = the admin sees no employee's records */
export const adminOrganizationIds = async (employeeId: number, transaction?: Transaction): Promise<number[]> => {
  const rows = await AssignAdminHrmsAccess.findAll({ where: { employee_id: employeeId }, attributes: ['organization_id'], raw: true, transaction })
  return [...new Set(rows.map((r) => Number(r.organization_id)).filter((id) => id > 0))]
}
