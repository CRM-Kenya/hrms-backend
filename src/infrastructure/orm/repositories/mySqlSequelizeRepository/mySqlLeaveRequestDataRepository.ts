import { TMySqlLeaveRequestDataRepoPort } from '@/application/port/mysql/mySqlLeaveRequestDataRepoPort'
import { AirTicketDetails } from '@/infrastructure/orm/sqlize/models/AirTicketDetails'
import { AssignLeaveRequestAttachment } from '@/infrastructure/orm/sqlize/models/AssignLeaveRequestAttachment'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { LeaveReqApprover } from '@/infrastructure/orm/sqlize/models/LeaveReqApprover'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import { MLeaveStatus } from '@/infrastructure/orm/sqlize/models/MLeaveStatus'
import { TSOffDutyDate } from '@/infrastructure/orm/sqlize/models/TSOffDutyDate'
import { TimesheetOffDuty } from '@/infrastructure/orm/sqlize/models/TimesheetOffDuty'

export const mySqlLeaveRequestDataRepository: TMySqlLeaveRequestDataRepoPort = {
  airTicketDetails: AirTicketDetails,
  assignLeaveRequestAttachment: AssignLeaveRequestAttachment,
  department: Department,
  designation: Designation,
  employee: Employee,
  hrLeavePolicyDetail: HrLeavePolicyDetail,
  hrPolicy: HrPolicy,
  leaveReqApprover: LeaveReqApprover,
  leaveRequest: LeaveRequest,
  mLeaveRequestType: MLeaveRequestType,
  mLeaveStatus: MLeaveStatus,
  tSOffDutyDate: TSOffDutyDate,
  timesheetOffDuty: TimesheetOffDuty,
}
