import type { ApprovalRoutingRule } from '@/infrastructure/orm/sqlize/models/ApprovalRoutingRule'
import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'

/** The tables the ApprovalRouting use case reads and writes. */
export type TMySqlApprovalRoutingDataRepoPort = {
  approvalRoutingRule: typeof ApprovalRoutingRule
  approvalWorkflow: typeof ApprovalWorkflow
  employee: typeof Employee
  hrPolicy: typeof HrPolicy
}
