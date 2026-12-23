import { TMySqlLeavePlansDataRepoPort } from '@/application/port/mysql/mySqlLeavePlansDataRepoPort'
import { AssignLeavePlanAttachment } from '@/infrastructure/orm/sqlize/models/AssignLeavePlanAttachment'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { LeavePlan } from '@/infrastructure/orm/sqlize/models/LeavePlan'
import { LeavePlanApprover } from '@/infrastructure/orm/sqlize/models/LeavePlanApprover'
import { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import { MLeaveStatus } from '@/infrastructure/orm/sqlize/models/MLeaveStatus'

export const mySqlLeavePlansDataRepository: TMySqlLeavePlansDataRepoPort = {
  assignLeavePlanAttachment: AssignLeavePlanAttachment,
  department: Department,
  employee: Employee,
  hrPolicy: HrPolicy,
  leavePlan: LeavePlan,
  leavePlanApprover: LeavePlanApprover,
  mLeaveRequestType: MLeaveRequestType,
  mLeaveStatus: MLeaveStatus,
}
