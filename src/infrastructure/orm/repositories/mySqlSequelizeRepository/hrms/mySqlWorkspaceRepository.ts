import { Op, Transaction } from 'sequelize'
import { mySqlWorkspaceRepoPort } from '@/application/port/mysql/hrms/mySqlWorkspaceRepoPort'
import { departmentInclude, designationInclude } from '@/application/useCase/hrms/onboarding/onboardingCommon'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { DepartmentEmployees } from '@/infrastructure/orm/sqlize/models/DepartmentEmployees'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { MLeaveStatus } from '@/infrastructure/orm/sqlize/models/MLeaveStatus'

const employeeRef = { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'], required: true }

export const MySqlWorkspaceRepository: mySqlWorkspaceRepoPort<Transaction> = {
  directReportIds: async (supervisorId, transaction) => {
    const rows = await Employee.findAll({ where: { emp_direct_supervisor_name_id: supervisorId, is_active: 1 }, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },

  hodDepartments: async (employeeId, transaction) => {
    const rows = await Department.findAll({ where: { hod_employee_id: employeeId }, attributes: ['id', 'name'], order: [['name', 'ASC']], raw: true, transaction })
    return rows.map((r) => ({ id: r.id, name: r.name }))
  },

  departmentEmployeeIds: async (departmentId, transaction) => {
    const [byField, byMembership] = await Promise.all([
      Employee.findAll({ where: { emp_department_id: departmentId, is_active: 1 }, attributes: ['id'], raw: true, transaction }),
      DepartmentEmployees.findAll({ where: { department_id: departmentId }, attributes: ['employee_id'], raw: true, transaction }),
    ])
    const ids = new Set<number>([...byField.map((r) => r.id), ...byMembership.map((r) => r.employee_id)])
    if (!ids.size) return []
    const active = await Employee.findAll({ where: { id: { [Op.in]: [...ids] }, is_active: 1 }, attributes: ['id'], raw: true, transaction })
    return active.map((r) => r.id)
  },

  members: async (ids, transaction) => {
    if (!ids.length) return []
    return Employee.findAll({
      where: { id: { [Op.in]: ids } },
      attributes: ['id', 'code', 'employee_name', 'emp_join_date', 'emp_per_dob', 'emp_designation_id', 'emp_department_id', 'emp_direct_supervisor_name_id'],
      include: [designationInclude, departmentInclude],
      order: [['employee_name', 'ASC']],
      transaction,
    })
  },

  leaveBetween: async (ids, from, to, transaction) => {
    if (!ids.length) return []
    const approved = (await MLeaveStatus.findAll({ attributes: ['id', 'name'], raw: true, transaction })).filter((s) => /^approv/i.test(s.name.trim()))
    if (!approved.length) return []
    const rows = await LeaveRequest.findAll({
      where: { emp_id: { [Op.in]: ids }, status_id: { [Op.in]: approved.map((s) => s.id) }, from_date: { [Op.lte]: to }, to_date: { [Op.gte]: from } },
      attributes: ['emp_id', 'from_date', 'to_date', 'total_days', 'relief_officer_id'],
      order: [['from_date', 'ASC']],
      raw: true,
      transaction,
    })
    return rows.map((r) => ({ emp_id: r.emp_id, from_date: r.from_date, to_date: r.to_date, total_days: r.total_days ?? null, relief_officer_id: r.relief_officer_id ?? null }))
  },

  probation: async (ids, transaction) => {
    if (!ids.length) return []
    return EmployeeConfirmation.findAll({
      where: { employee_id: { [Op.in]: ids }, status: { [Op.in]: ['on_probation', 'pending_confirmation', 'extended'] } },
      include: [employeeRef],
      order: [['due_date', 'ASC']],
      transaction,
    })
  },

  exits: async (ids, transaction) => {
    if (!ids.length) return []
    return ExitRequest.findAll({
      where: { employee_id: { [Op.in]: ids }, status: { [Op.in]: ['pending', 'approved', 'ongoing'] } },
      include: [employeeRef],
      order: [['last_working_day', 'ASC']],
      transaction,
    })
  },
}
