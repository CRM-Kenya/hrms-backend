import { TMySqlLeavePolicyDataRepoPort } from '@/application/port/mysql/hrms/mySqlLeavePolicyDataRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'

export const mySqlLeavePolicyDataRepository: TMySqlLeavePolicyDataRepoPort = {
  approvalWorkflow: ApprovalWorkflow,
  hrLeavePolicyDetail: HrLeavePolicyDetail,
  hrPolicy: HrPolicy,
}
