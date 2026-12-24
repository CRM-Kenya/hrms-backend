import { Transaction } from 'sequelize'
import { MySqlExitRecipientsRepository as recipientsRepo } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExitRecipientsRepository'
import { TRecipients } from './exitTargets'

/**
 * People picked in a recipient / assignee block of the exit screens, for one exiting employee:
 * line manager, head of department, the employee, members of the chosen employee groups, admins holding the chosen
 * HRMS roles in the employee's organization, and named employees. Employees who left are dropped.
 */
export const resolveExitRecipients = async (recipients: Partial<TRecipients> | undefined, employeeId: number, transaction: Transaction): Promise<number[]> => {
  if (!recipients) return []
  const employee = await recipientsRepo.findEmployeeRef(employeeId, transaction)
  const ids = new Set<number>()
  if (recipients.self) ids.add(employeeId)
  if (recipients.line_manager && employee?.emp_direct_supervisor_name_id) ids.add(Number(employee.emp_direct_supervisor_name_id))
  if (recipients.hod && employee?.emp_department_id) {
    const hod = await recipientsRepo.findDepartmentHod(employee.emp_department_id, transaction)
    if (hod) ids.add(hod)
  }
  if (recipients.admin_role_ids?.length) {
    ;(await recipientsRepo.findAdminEmployeeIds(recipients.admin_role_ids, employee?.emp_doc_sponsor_id ?? null, transaction)).forEach((id) => ids.add(id))
  }
  if (recipients.employee_group_ids?.length) {
    ;(await recipientsRepo.findGroupMemberIds(recipients.employee_group_ids, transaction)).forEach((id) => ids.add(id))
  }
  ;(recipients.employee_ids ?? []).forEach((id) => ids.add(Number(id)))
  if (!ids.size) return []
  // the exiting employee is kept (self), everybody else must still be active
  const activeIds = new Set(await recipientsRepo.findActiveEmployeeIds([...ids], transaction))
  return [...ids].filter((id) => activeIds.has(id) || (recipients.self && id === employeeId))
}
