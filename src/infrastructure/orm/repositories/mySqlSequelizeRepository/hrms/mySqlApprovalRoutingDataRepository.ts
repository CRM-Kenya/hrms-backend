import { TMySqlApprovalRoutingDataRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRoutingDataRepoPort'
import { ApprovalRoutingRule } from '@/infrastructure/orm/sqlize/models/ApprovalRoutingRule'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'

export const mySqlApprovalRoutingDataRepository: TMySqlApprovalRoutingDataRepoPort = {
  approvalRoutingRule: ApprovalRoutingRule,
  approvalWorkflow: ApprovalWorkflow,
  employee: Employee,
  hrPolicy: HrPolicy,
}
