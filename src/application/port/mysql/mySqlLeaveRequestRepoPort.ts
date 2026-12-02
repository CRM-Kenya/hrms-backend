import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1LeaveRequestBody,
  PostApiV1LeaveRequestBodyAirTicketDetailsItem,
  PostApiV1LeaveRequestBodyApproverItem,
  PutApiV1LeaveRequestIdBody,
  PutApiV1LeaveRequestIdBodyAirTicketDetailsItem,
  StatusCount,
} from '@/domain/types/models/api.schemas'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { LeaveDayAdjustment } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustment'
import { AssignLeaveRequestAttachment } from '@/infrastructure/orm/sqlize/models/AssignLeaveRequestAttachment'
import { FindAndCountOptions } from 'sequelize'
import { HrBulkUploadLog } from '@/infrastructure/orm/sqlize/models/HrBulkUploadLog'
import { TLeaveCalendar } from '@/application/utils/common/leaveCalculationUtils'

/** m_leave_status ids resolved by name (B107 seeds Pending, Approved, Rejected, Cancelled and Draft) */
export type TLeaveStatusIds = {
  pending: number
  approved: number
  rejected: number
  cancelled: number
  draft: number
}

/** Employee fields used by eligibility, proration, approvals and relief officer checks */
export type TLeaveEmployee = Pick<
  Employee,
  | 'id'
  | 'code'
  | 'employee_name'
  | 'profile_image'
  | 'emp_comm_business_email'
  | 'paygrade_id'
  | 'employment_status'
  | 'emp_per_gender'
  | 'emp_join_date'
  | 'contract_start_date'
  | 'confirmation_date'
  | 'emp_department_id'
  | 'emp_designation_id'
  | 'emp_direct_supervisor_name_id'
  | 'emp_doc_sponsor_id'
  | 'is_active'
>

/** Fields of a policy based leave request (B107) */
export type TPolicyLeaveRequestInput = Partial<
  Pick<
    LeaveRequest,
    | 'emp_id'
    | 'req_type_id'
    | 'status_id'
    | 'status_by_supervisor'
    | 'status_by_manager'
    | 'from_date'
    | 'to_date'
    | 'leaving_date'
    | 'joining_date'
    | 'total_days'
    | 'reason'
    | 'code'
    | 'start_half_day'
    | 'end_half_day'
    | 'air_ticket'
    | 'include_holiday_weekend'
    | 'remarks'
    | 'policy_id'
    | 'duration'
    | 'duration_unit'
    | 'relief_officer_id'
    | 'relief_officer_status'
    | 'handover_note'
    | 'is_backdated'
    | 'source'
    | 'bulk_upload_id'
    | 'approved_by_manager'
    | 'rejected_by'
    | 'resumption_status'
    | 'actual_resumption_date'
    | 'resumption_confirmed_by'
    | 'resumption_confirmed_at'
    | 'cancelled_at'
    | 'created_by'
    | 'updated_by'
  >
>

export type TLeaveDayRow = Pick<LeaveRequest, 'id' | 'status_id' | 'duration' | 'duration_unit' | 'total_days' | 'from_date' | 'to_date'>

export type TLeaveCountRow = { key: string | number | null; name: string | null; total: number }

export type mySqlLeaveRequestRepoPort<T> = {
  create: (input: PostApiV1LeaveRequestBody, transaction: T) => Promise<number>
  createAirTicket: (
    requestAirRicket: PostApiV1LeaveRequestBodyAirTicketDetailsItem[],
    leaveRequestID: number,
    transaction: T,
  ) => Promise<void>
  createQueryApprover: (
    queryApprover: PostApiV1LeaveRequestBodyApproverItem[],
    leaveRequestID: number,
    transaction: T,
  ) => Promise<void>
  updateQueryApprover: (leaveRequestID: number, transaction: T) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1LeaveRequestIdBody,
    transaction: T,
  ) => Promise<void>
  editAirTicket: (
    id: number,
    input: PutApiV1LeaveRequestIdBodyAirTicketDetailsItem[],
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: LeaveRequest[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<LeaveRequest>
  getStatusCounts: (
    transaction: T,
    emp_id: number,
    start_date?: Date,
    end_date?: Date,
  ) => Promise<StatusCount[]>
  getAll: (transaction: T) => Promise<LeaveRequest[]>
  getAllLeaveRequests: (
    emp_id: number,
    start_date: string,
    end_date: string,
    transaction: T,
  ) => Promise<LeaveRequest[]>

  /* ---------------------------- B107 policy based leave ---------------------------- */
  getLeaveStatuses: (transaction: T) => Promise<TLeaveStatusIds>
  getEmployeeForLeave: (id: number, transaction: T) => Promise<TLeaveEmployee | null>
  getEmployeesForLeave: (ids: number[], transaction: T) => Promise<TLeaveEmployee[]>
  findEmployeesByCodes: (codes: string[], transaction: T) => Promise<TLeaveEmployee[]>
  /** Weekends (active weekday setting) and active public holidays */
  getLeaveCalendar: (transaction: T) => Promise<TLeaveCalendar>
  nextCode: (transaction: T) => Promise<string>
  createPolicyRequest: (input: TPolicyLeaveRequestInput, transaction: T) => Promise<LeaveRequest>
  updateRequest: (id: number, input: TPolicyLeaveRequestInput, transaction: T) => Promise<void>
  /** Request with employee (designation, department), policy settings, leave type, status and relief officer */
  getRequest: (id: number, transaction: T) => Promise<LeaveRequest | null>
  getAttachments: (id: number, transaction: T) => Promise<AssignLeaveRequestAttachment[]>
  /** Requests of the employee in the given statuses overlapping the period */
  findOverlapping: (empId: number, fromDate: string, toDate: string, statusIds: number[], transaction: T, excludeId?: number) => Promise<LeaveRequest[]>
  /** Requests of the employee for the policy starting in the period */
  countApplications: (empId: number, policyId: number, fromDate: string, toDate: string, statusIds: number[], transaction: T, excludeId?: number) => Promise<number>
  /** Days of the employee's policy requests starting in the year (used / pending recalculation) */
  listPolicyRequestDays: (empId: number, policyId: number, year: number, transaction: T) => Promise<TLeaveDayRow[]>
  /** Active blocked-day actions of the employee and policy overlapping the period */
  findBlockedDays: (empId: number, policyId: number, fromDate: string, toDate: string, transaction: T) => Promise<LeaveDayAdjustment[]>
  /** Approved requests starting / ending on a date (commencement and resumption notifications) */
  findApprovedByDate: (column: 'from_date' | 'joining_date', date: string, statusId: number, transaction: T) => Promise<LeaveRequest[]>
  /** Leave applications of the year grouped by leave type (policy), status or month */
  countForDashboard: (groupBy: 'policy' | 'status' | 'month', year: number, transaction: T) => Promise<TLeaveCountRow[]>
  listEmployeeRequests: (empId: number, transaction: T) => Promise<LeaveRequest[]>
  /** status_transition_log row (module_name = leave_request) */
  logStatusTransition: (entityId: number, fromStatus: string, toStatus: string, userId: number | undefined, transaction: T) => Promise<void>
  organizationExists: (id: number, transaction: T) => Promise<boolean>
  createBulkUploadLog: (input: Partial<HrBulkUploadLog>, transaction: T) => Promise<HrBulkUploadLog>
  updateBulkUploadLog: (id: number, input: Partial<HrBulkUploadLog>, transaction: T) => Promise<void>
  /** Generic list (findAndCountAll) for the HRMS screens */
  listPolicyRequests: (options: FindAndCountOptions) => Promise<{ rows: LeaveRequest[]; count: number }>
}
