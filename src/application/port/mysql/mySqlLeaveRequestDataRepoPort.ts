import type { AirTicketDetails } from '@/infrastructure/orm/sqlize/models/AirTicketDetails'
import type { AssignLeaveRequestAttachment } from '@/infrastructure/orm/sqlize/models/AssignLeaveRequestAttachment'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import type { LeaveReqApprover } from '@/infrastructure/orm/sqlize/models/LeaveReqApprover'
import type { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import type { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import type { MLeaveStatus } from '@/infrastructure/orm/sqlize/models/MLeaveStatus'
import type { TSOffDutyDate } from '@/infrastructure/orm/sqlize/models/TSOffDutyDate'
import type { TimesheetOffDuty } from '@/infrastructure/orm/sqlize/models/TimesheetOffDuty'

/** The tables the LeaveRequest use case reads and writes. */
export type TMySqlLeaveRequestDataRepoPort = {
  airTicketDetails: typeof AirTicketDetails
  assignLeaveRequestAttachment: typeof AssignLeaveRequestAttachment
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  hrLeavePolicyDetail: typeof HrLeavePolicyDetail
  hrPolicy: typeof HrPolicy
  leaveReqApprover: typeof LeaveReqApprover
  leaveRequest: typeof LeaveRequest
  mLeaveRequestType: typeof MLeaveRequestType
  mLeaveStatus: typeof MLeaveStatus
  tSOffDutyDate: typeof TSOffDutyDate
  timesheetOffDuty: typeof TimesheetOffDuty
}
