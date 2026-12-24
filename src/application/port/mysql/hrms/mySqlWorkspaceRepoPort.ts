import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import type { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'

export type TWorkspaceLeave = { emp_id: number; from_date: string; to_date: string; total_days: number | null; relief_officer_id: number | null }

/** B311 Role-based workspaces: the people a supervisor or Head of Department looks after */
export type mySqlWorkspaceRepoPort<T> = {
  /** active employees whose direct supervisor is this employee */
  directReportIds: (supervisorId: number, transaction: T) => Promise<number[]>
  /** departments this employee heads */
  hodDepartments: (employeeId: number, transaction: T) => Promise<{ id: number; name: string }[]>
  /** active employees of a department (department field or department membership) */
  departmentEmployeeIds: (departmentId: number, transaction: T) => Promise<number[]>
  members: (ids: number[], transaction: T) => Promise<Employee[]>
  /** approved leave that overlaps from..to */
  leaveBetween: (ids: number[], from: string, to: string, transaction: T) => Promise<TWorkspaceLeave[]>
  probation: (ids: number[], transaction: T) => Promise<EmployeeConfirmation[]>
  exits: (ids: number[], transaction: T) => Promise<ExitRequest[]>
}
