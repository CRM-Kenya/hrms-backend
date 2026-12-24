export type TDepartmentRow = { id: number; name: string; hod_employee_id: number | null }
export type TDepartmentLink = { department_id: number; employee_id: number }
export type TDepartmentPersonRow = { id: number; code: string; employee_name: string }

/** B103 Head of Department: departments, their members (department_employees) and m_department.hod_employee_id */
export type mySqlDepartmentHodRepoPort<T> = {
  departments: (transaction: T) => Promise<TDepartmentRow[]>
  memberLinks: (transaction: T) => Promise<TDepartmentLink[]>
  activeEmployees: (ids: number[], transaction: T) => Promise<TDepartmentPersonRow[]>
  departmentExists: (id: number, transaction: T) => Promise<boolean>
  isMember: (departmentId: number, employeeId: number, transaction: T) => Promise<boolean>
  isActiveEmployee: (employeeId: number, transaction: T) => Promise<boolean>
  setHod: (departmentId: number, employeeId: number | null, transaction: T) => Promise<void>
}
