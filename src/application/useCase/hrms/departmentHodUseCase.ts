import { Transaction } from 'sequelize'
import { mySqlDepartmentHodRepoPort } from '@/application/port/mysql/hrms/mySqlDepartmentHodRepoPort'
import { badRequestError, notFoundError } from './leaveCommon'

export type TDepartmentHodDeps = { hodRepo: mySqlDepartmentHodRepoPort<Transaction> }

/**
 * B103 Head of Department: the HOD of a department is one of the employees of that department
 * (`department_employees`). Approvals, notifications and requisitions read it from `m_department.hod_employee_id`.
 */
export const departmentHodListUseCase = async ({ hodRepo }: TDepartmentHodDeps, transaction: Transaction) => {
  const departments = await hodRepo.departments(transaction)
  const links = await hodRepo.memberLinks(transaction)
  const ids = [...new Set([...links.map((l) => l.employee_id), ...departments.map((d) => d.hod_employee_id).filter(Boolean)])] as number[]
  const people = await hodRepo.activeEmployees(ids, transaction)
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

export const departmentHodSetUseCase = async ({ hodRepo }: TDepartmentHodDeps, departmentId: number, employeeId: number | null, transaction: Transaction) => {
  if (!(await hodRepo.departmentExists(departmentId, transaction))) throw notFoundError('Department', departmentId)
  if (employeeId !== null) {
    if (!(await hodRepo.isMember(departmentId, employeeId, transaction))) throw badRequestError('The Head of Department must be an employee of the department')
    if (!(await hodRepo.isActiveEmployee(employeeId, transaction))) throw badRequestError('The employee is not active')
  }
  await hodRepo.setHod(departmentId, employeeId, transaction)
  return { success: true, department_id: departmentId, hod_employee_id: employeeId }
}
