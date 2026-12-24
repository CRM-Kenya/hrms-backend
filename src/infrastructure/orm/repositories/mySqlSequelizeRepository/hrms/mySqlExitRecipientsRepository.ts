import { Op, Transaction } from 'sequelize'
import { mySqlExitRecipientsRepoPort, TExitEmployeeRef } from '@/application/port/mysql/hrms/mySqlExitRecipientsRepoPort'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'

export const MySqlExitRecipientsRepository: mySqlExitRecipientsRepoPort<Transaction> = {
  findEmployeeRef: (employeeId, transaction) =>
    Employee.findOne({
      where: { id: employeeId },
      attributes: ['id', 'emp_direct_supervisor_name_id', 'emp_department_id', 'emp_doc_sponsor_id'],
      transaction,
      orgScopeOff: true,
    } as never) as unknown as Promise<TExitEmployeeRef | null>,

  findDepartmentHod: async (departmentId, transaction) => {
    const department = await Department.findByPk(departmentId, { attributes: ['id', 'hod_employee_id'], transaction })
    return department?.hod_employee_id ? Number(department.hod_employee_id) : null
  },

  findAdminEmployeeIds: async (roleIds, organizationId, transaction) => {
    const admins = await AssignAdminHrmsAccess.findAll({
      where: { roles_id: { [Op.in]: roleIds }, ...(organizationId ? { organization_id: organizationId } : {}) },
      attributes: ['employee_id'],
      transaction,
    })
    return admins.map((a) => Number(a.employee_id))
  },

  findGroupMemberIds: async (groupIds, transaction) => {
    const members = await EmployeeGroupMember.findAll({ where: { group_id: { [Op.in]: groupIds }, is_active: 1 }, attributes: ['employee_id'], transaction })
    return members.map((m) => Number(m.employee_id))
  },

  findActiveEmployeeIds: async (ids, transaction) => {
    const active = await Employee.findAll({ where: { id: { [Op.in]: ids }, is_active: 1 }, attributes: ['id'], transaction, orgScopeOff: true } as never)
    return active.map((e) => e.id)
  },
}
