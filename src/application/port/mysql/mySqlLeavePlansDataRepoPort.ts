import type { AssignLeavePlanAttachment } from '@/infrastructure/orm/sqlize/models/AssignLeavePlanAttachment'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import type { LeavePlan } from '@/infrastructure/orm/sqlize/models/LeavePlan'
import type { LeavePlanApprover } from '@/infrastructure/orm/sqlize/models/LeavePlanApprover'
import type { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import type { MLeaveStatus } from '@/infrastructure/orm/sqlize/models/MLeaveStatus'

/** The tables the LeavePlans use case reads and writes. */
export type TMySqlLeavePlansDataRepoPort = {
  assignLeavePlanAttachment: typeof AssignLeavePlanAttachment
  department: typeof Department
  employee: typeof Employee
  hrPolicy: typeof HrPolicy
  leavePlan: typeof LeavePlan
  leavePlanApprover: typeof LeavePlanApprover
  mLeaveRequestType: typeof MLeaveRequestType
  mLeaveStatus: typeof MLeaveStatus
}
