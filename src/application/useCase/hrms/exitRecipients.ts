import { Op, Transaction } from 'sequelize'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'
import { TRecipients } from './exitTargets'

/**
 * People picked in a recipient / assignee block of the exit screens, for one exiting employee:
 * line manager, head of department, the employee, members of the chosen employee groups, admins holding the chosen
 * HRMS roles in the employee's organization, and named employees. Employees who left are dropped.
 */
export const resolveExitRecipients = async (recipients: Partial<TRecipients> | undefined, employeeId: number, transaction: Transaction): Promise<number[]> => {
  if (!recipients) return []
  const employee = await Employee.findOne({
    where: { id: employeeId },
    attributes: ['id', 'emp_direct_supervisor_name_id', 'emp_department_id', 'emp_doc_sponsor_id'],
    transaction,
    orgScopeOff: true,
  } as never)
  const ids = new Set<number>()
  if (recipients.self) ids.add(employeeId)
  if (recipients.line_manager && employee?.emp_direct_supervisor_name_id) ids.add(Number(employee.emp_direct_supervisor_name_id))
  if (recipients.hod && employee?.emp_department_id) {
    const department = await Department.findByPk(employee.emp_department_id, { attributes: ['id', 'hod_employee_id'], transaction })
    if (department?.hod_employee_id) ids.add(Number(department.hod_employee_id))
  }
  if (recipients.admin_role_ids?.length) {
    const admins = await AssignAdminHrmsAccess.findAll({
      where: { roles_id: { [Op.in]: recipients.admin_role_ids }, ...(employee?.emp_doc_sponsor_id ? { organization_id: employee.emp_doc_sponsor_id } : {}) },
      attributes: ['employee_id'],
      transaction,
    })
    admins.forEach((a) => ids.add(Number(a.employee_id)))
  }
  if (recipients.employee_group_ids?.length) {
    const members = await EmployeeGroupMember.findAll({ where: { group_id: { [Op.in]: recipients.employee_group_ids }, is_active: 1 }, attributes: ['employee_id'], transaction })
    members.forEach((m) => ids.add(Number(m.employee_id)))
  }
  ;(recipients.employee_ids ?? []).forEach((id) => ids.add(Number(id)))
  if (!ids.size) return []
  // the exiting employee is kept (self), everybody else must still be active
  const active = await Employee.findAll({ where: { id: { [Op.in]: [...ids] }, is_active: 1 }, attributes: ['id'], transaction, orgScopeOff: true } as never)
  const activeIds = new Set(active.map((e) => e.id))
  return [...ids].filter((id) => activeIds.has(id) || (recipients.self && id === employeeId))
}
