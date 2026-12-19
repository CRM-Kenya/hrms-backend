import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestChangeLog } from '@/infrastructure/orm/sqlize/models/ExitRequestChangeLog'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import { EmpFinalSettlement } from '@/infrastructure/orm/sqlize/models/EmpFinalSettlement'

export type TExitStatus = ExitRequest['status']

export type TExitRequestListQuery = {
  page: number
  pageSize: number
  search?: string
  statuses?: TExitStatus[]
  /** last day of work on or after this date */
  lastDayFrom?: string
  /** last day of work on or before this date */
  lastDayTo?: string
}

export type TExitRequestCreate = Pick<
  ExitRequest,
  | 'employee_id'
  | 'initiator_id'
  | 'initiator_type'
  | 'exit_mode_id'
  | 'policy_id'
  | 'request_date'
  | 'last_working_day'
  | 'notice_period_days'
  | 'exit_comment'
  | 'resignation_letter_text'
  | 'custom_reason'
  | 'status'
  | 'source'
> &
  Partial<Pick<ExitRequest, 'contact_address' | 'contact_phone' | 'contact_personal_email'>> & { created_by: number }

export type TExitRequestUpdate = Partial<
  Pick<ExitRequest, 'code' | 'status' | 'last_working_day' | 'cancelled_by' | 'cancelled_at' | 'exited_at' | 'exit_mode_id'>
> & { updated_by?: number }

export type TPagedEmployees = { rows: Employee[]; count: number }

export type mySqlExitRequestRepoPort<T> = {
  list: (query: TExitRequestListQuery, transaction: T) => Promise<{ rows: ExitRequest[]; count: number }>
  getById: (id: number, transaction: T) => Promise<ExitRequest | null>
  /** open request (pending / approved / ongoing) of an employee */
  findOpenForEmployee: (employeeId: number, transaction: T) => Promise<ExitRequest | null>
  create: (input: TExitRequestCreate, transaction: T) => Promise<ExitRequest>
  update: (id: number, input: TExitRequestUpdate, transaction: T) => Promise<void>
  setReasons: (exitRequestId: number, reasonIds: number[], transaction: T) => Promise<void>
  addChangeLog: (
    input: Pick<ExitRequestChangeLog, 'exit_request_id' | 'change_type' | 'old_value' | 'new_value' | 'reason' | 'created_by'>,
    transaction: T,
  ) => Promise<void>
  /** number of requests per status (request date in the period) */
  countByStatus: (from: string | undefined, to: string | undefined, transaction: T) => Promise<{ status: TExitStatus; total: number }[]>
  /** ongoing (scheduled) exits whose last day of work has passed */
  listDueExits: (today: string, transaction: T) => Promise<ExitRequest[]>
  /** marks the employee as exited: inactive, separation mode and final settlement date */
  deactivateEmployee: (employeeId: number, exitModeId: number, lastWorkingDay: string, actorId: number, transaction: T) => Promise<void>
  getEmployee: (id: number, transaction: T) => Promise<Employee | null>
  countActiveEmployees: (transaction: T) => Promise<number>
  /** employees who left (inactive), newest last day first; last day = exit request / final settlement date */
  listExitedEmployees: (
    query: { page: number; pageSize: number; search?: string; from?: string; to?: string },
    transaction: T,
  ) => Promise<TPagedEmployees>
  countExitedEmployees: (from: string | undefined, to: string | undefined, transaction: T) => Promise<number>
  /** latest exited request of each employee */
  findExitedRequests: (employeeIds: number[], transaction: T) => Promise<ExitRequest[]>
  /** active employees whose contract ends between the dates and who have no open exit request */
  listExpiringContracts: (
    query: { page: number; pageSize: number; search?: string; from: string; to: string },
    transaction: T,
  ) => Promise<TPagedEmployees>
  /** exit policy of an exit mode (active exit policies only) */
  findExitPolicy: (exitModeId: number, transaction: T, designationId?: number | null) => Promise<HrExitPolicyDetail | null>
  /** latest final settlement of the employee */
  findFinalSettlement: (employeeId: number, transaction: T) => Promise<EmpFinalSettlement | null>
  listExitModes: (transaction: T) => Promise<{ id: number; name: string }[]>
  listExitReasons: (transaction: T) => Promise<{ id: number; name: string }[]>
}
