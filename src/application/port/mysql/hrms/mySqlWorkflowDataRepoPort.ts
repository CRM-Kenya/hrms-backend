import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'

/** The tables the Workflow use case reads and writes. */
export type TMySqlWorkflowDataRepoPort = {
  approvalWorkflow: typeof ApprovalWorkflow
  approvalWorkflowStep: typeof ApprovalWorkflowStep
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  mJobRoles: typeof MJobRoles
}
