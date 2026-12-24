import type { HrAttendance } from '@/infrastructure/orm/sqlize/models/HrAttendance'
import type { HrShift } from '@/infrastructure/orm/sqlize/models/HrShift'
import type { HrShiftAssignment } from '@/infrastructure/orm/sqlize/models/HrShiftAssignment'
import type { HrTimeRequest } from '@/infrastructure/orm/sqlize/models/HrTimeRequest'

export type TTimePaging = { page: number; pageSize: number }
export type TAttendanceFilter = { from: string; to: string; employeeId?: number; status?: string }
export type TRosterFilter = { from: string; to: string; employeeId?: number; shiftId?: number }
export type TShiftData = { name: string; start_time: string; end_time: string; grace_minutes: number; location: string | null; is_active: number }
export type TAttendanceData = { clock_in?: Date | null; clock_out?: Date | null; worked_minutes?: number; status?: 'on_time' | 'late' | 'absent'; source?: 'self' | 'hr'; updated_by?: number }
export type TTimeRequestData = { employee_id: number; approver_id: number; request_type: 'lateness' | 'absence'; request_date: string; expected_time: string | null; reason: string; status: 'pending'; created_by: number }
export type TTimeEmployee = { id: number; is_active: number; emp_direct_supervisor_name_id?: number | null }
export type TAttendanceOfDay = { employee_id: number; status: string; clock_in: Date | null; clock_out: Date | null }

/** B-Time Management: shifts, roster, attendance and lateness/absence requests */
export type mySqlTimeManagementRepoPort<T> = {
  // attendance
  findAttendanceInRange: (employeeId: number, from: string, to: string, transaction: T) => Promise<HrAttendance[]>
  findAttendanceOn: (employeeId: number, date: string, transaction: T) => Promise<HrAttendance | null>
  createAttendance: (data: TAttendanceData & { employee_id: number; work_date: string; created_by: number }, transaction: T) => Promise<HrAttendance>
  updateAttendance: (record: HrAttendance, data: TAttendanceData, transaction: T) => Promise<void>
  listAttendance: (filter: TAttendanceFilter, paging: TTimePaging, transaction: T) => Promise<{ count: number; rows: HrAttendance[] }>
  findAttendanceOfDay: (date: string, transaction: T) => Promise<TAttendanceOfDay[]>
  // roster
  findAssignmentOn: (employeeId: number, date: string, transaction: T) => Promise<HrShiftAssignment | null>
  findAssignmentsInRange: (employeeId: number, from: string, to: string, transaction: T) => Promise<HrShiftAssignment[]>
  listAssignments: (filter: TRosterFilter, paging: TTimePaging, transaction: T) => Promise<{ count: number; rows: HrShiftAssignment[] }>
  countAssignmentsOn: (date: string, transaction: T) => Promise<number>
  countAssignmentsOfShiftFrom: (shiftId: number, from: string, transaction: T) => Promise<number>
  deleteAssignmentsOfShift: (shiftId: number, transaction: T) => Promise<void>
  /** Gives each employee the shift on each day, replacing what they had on those days */
  replaceAssignments: (employeeIds: number[], days: string[], shiftId: number, actorId: number, transaction: T) => Promise<void>
  clearAssignments: (employeeIds: number[], days: string[], transaction: T) => Promise<number>
  // shifts
  listShifts: (transaction: T) => Promise<HrShift[]>
  findShift: (id: number, transaction: T) => Promise<HrShift | null>
  findActiveShift: (id: number, transaction: T) => Promise<HrShift | null>
  /** Names of the other shifts of the organization (all shifts when no id is excluded) */
  findShiftNames: (organizationId: number | null, exceptId: number | null, transaction: T) => Promise<string[]>
  createShift: (data: TShiftData & { organization_id: number | null; created_by: number }, transaction: T) => Promise<HrShift>
  updateShift: (shift: HrShift, data: TShiftData & { updated_by: number }, transaction: T) => Promise<void>
  deleteShift: (shift: HrShift, transaction: T) => Promise<void>
  countActiveShifts: (transaction: T) => Promise<number>
  // employees
  findEmployee: (id: number, transaction: T) => Promise<TTimeEmployee | null>
  /** How many of the given employees are active (inside the organization when one is given) */
  countActiveEmployees: (ids: number[], organizationId: number | null, transaction: T) => Promise<number>
  // lateness and absence requests
  findRequestsOf: (employeeId: number, transaction: T) => Promise<HrTimeRequest[]>
  findRequestsFor: (approverId: number, transaction: T) => Promise<HrTimeRequest[]>
  findRequestOf: (id: number, employeeId: number, transaction: T) => Promise<HrTimeRequest | null>
  findRequestFor: (id: number, approverId: number, transaction: T) => Promise<HrTimeRequest | null>
  countPendingRequest: (employeeId: number, type: string, date: string, transaction: T) => Promise<number>
  createRequest: (data: TTimeRequestData, transaction: T) => Promise<HrTimeRequest>
  updateRequest: (request: HrTimeRequest, data: Record<string, unknown>, transaction: T) => Promise<void>
  countPendingRequests: (transaction: T) => Promise<number>
}
