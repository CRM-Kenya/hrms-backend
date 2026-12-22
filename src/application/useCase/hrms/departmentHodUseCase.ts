import { Op, Transaction } from 'sequelize'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { DepartmentEmployees } from '@/infrastructure/orm/sqlize/models/DepartmentEmployees'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { badRequestError, notFoundError } from './leaveCommon'

/**
 * B103 Head of Department: the HOD of a department is one of the employees of that department
 * (`department_employees`). Approvals, notifications and requisitions read it from `m_department.hod_employee_id`.
 */
export const departmentHodListUseCase = async (transaction: Transaction) => {
  const departments = await Department.findAll({ attributes: ['id', 'name', 'hod_employee_id'], order: [['name', 'ASC']], raw: true, transaction })
  const links = await DepartmentEmployees.findAll({ attributes: ['department_id', 'employee_id'], raw: true, transaction })
  const people = await Employee.findAll({
    where: { is_active: 1, id: { [Op.in]: [...new Set([...links.map((l) => l.employee_id), ...departments.map((d) => d.hod_employee_id).filter(Boolean)])] as number[] } },
    attributes: ['id', 'code', 'employee_name'],
    raw: true,
    transaction,
  })
  const byId = new Map(people.map((p) => [p.id, { id: p.id, code: p.code, name: p.employee_name }]))
  return departments.map((department) => {
    const members = links.filter((l) => l.department_id === department.id).map((l) => byId.get(l.employee_id)).filter(Boolean)
    return {
      id: department.id,
      name: department.name,
      hod: department.hod_employee_id ? byId.get(department.hod_employee_id) ?? null : null,
      members,
    }
  })
}

export const departmentHodSetUseCase = async (departmentId: number, employeeId: number | null, transaction: Transaction) => {
  const department = await Department.findByPk(departmentId, { attributes: ['id'], transaction })
  if (!department) throw notFoundError('Department', departmentId)
  if (employeeId !== null) {
    const member = await DepartmentEmployees.findOne({ where: { department_id: departmentId, employee_id: employeeId }, transaction })
    if (!member) throw badRequestError('The Head of Department must be an employee of the department')
    const active = await Employee.findOne({ where: { id: employeeId, is_active: 1 }, attributes: ['id'], transaction })
    if (!active) throw badRequestError('The employee is not active')
  }
  await Department.update({ hod_employee_id: employeeId }, { where: { id: departmentId }, transaction })
  return { success: true, department_id: departmentId, hod_employee_id: employeeId }
}
