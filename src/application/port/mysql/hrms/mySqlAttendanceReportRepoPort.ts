export type TRosterDay = { employee_id: number; work_date: string }
export type TAttendanceDay = { employee_id: number; work_date: string; status: string; worked_minutes: number }
export type TDepartmentOf = { id: number; emp_department_id: number | null }

/** B305 Attendance reports: what the roster and the attendance table hold for a period */
export type mySqlAttendanceReportRepoPort<T> = {
  /** The days employees are rostered on a shift, in the period (limited to one employee when given) */
  findRosterDays: (from: string, to: string, employeeId: number | undefined, transaction: T) => Promise<TRosterDay[]>
  /** The recorded attendance days in the period (limited to one employee when given) */
  findAttendanceDays: (from: string, to: string, employeeId: number | undefined, transaction: T) => Promise<TAttendanceDay[]>
  /** The department of each of the given employees */
  findDepartmentsOf: (employeeIds: number[], transaction: T) => Promise<TDepartmentOf[]>
}
