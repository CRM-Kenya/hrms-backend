export type TExitEmployeeRef = { id: number; emp_direct_supervisor_name_id: number | null; emp_department_id: number | null; emp_doc_sponsor_id: number | null }

/** Who receives the notifications and tasks of an exit (line manager, head of department, admins, groups) */
export type mySqlExitRecipientsRepoPort<T> = {
  /** The employee's line manager, department and organization (also for an employee the admin cannot see) */
  findEmployeeRef: (employeeId: number, transaction: T) => Promise<TExitEmployeeRef | null>
  findDepartmentHod: (departmentId: number, transaction: T) => Promise<number | null>
  /** Admins holding the HRMS roles, inside the organization when one is given */
  findAdminEmployeeIds: (roleIds: number[], organizationId: number | null, transaction: T) => Promise<number[]>
  findGroupMemberIds: (groupIds: number[], transaction: T) => Promise<number[]>
  /** Which of the employees are active */
  findActiveEmployeeIds: (ids: number[], transaction: T) => Promise<number[]>
}
