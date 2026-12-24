import type { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import type { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { Module } from '@/infrastructure/orm/sqlize/models/Module'

/** The tables the ApprovalOverview use case reads and writes. */
export type TMySqlApprovalOverviewDataRepoPort = {
  approvalRequest: typeof ApprovalRequest
  approvalRequestStep: typeof ApprovalRequestStep
  approvalWorkflow: typeof ApprovalWorkflow
  employee: typeof Employee
  module: typeof Module
}
