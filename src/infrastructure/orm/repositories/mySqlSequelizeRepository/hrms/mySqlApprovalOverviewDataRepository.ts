import { TMySqlApprovalOverviewDataRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalOverviewDataRepoPort'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'

export const mySqlApprovalOverviewDataRepository: TMySqlApprovalOverviewDataRepoPort = {
  approvalRequest: ApprovalRequest,
  approvalRequestStep: ApprovalRequestStep,
  approvalWorkflow: ApprovalWorkflow,
  employee: Employee,
  module: Module,
}
