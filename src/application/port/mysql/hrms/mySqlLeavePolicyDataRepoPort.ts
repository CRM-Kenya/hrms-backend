import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'

/** The tables the LeavePolicy use case reads and writes. */
export type TMySqlLeavePolicyDataRepoPort = {
  approvalWorkflow: typeof ApprovalWorkflow
  hrLeavePolicyDetail: typeof HrLeavePolicyDetail
  hrPolicy: typeof HrPolicy
}
