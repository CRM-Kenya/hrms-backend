import { TMySqlWorkflowDataRepoPort } from '@/application/port/mysql/hrms/mySqlWorkflowDataRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'

export const mySqlWorkflowDataRepository: TMySqlWorkflowDataRepoPort = {
  approvalWorkflow: ApprovalWorkflow,
  approvalWorkflowStep: ApprovalWorkflowStep,
  department: Department,
  designation: Designation,
  employee: Employee,
  mJobRoles: MJobRoles,
}
