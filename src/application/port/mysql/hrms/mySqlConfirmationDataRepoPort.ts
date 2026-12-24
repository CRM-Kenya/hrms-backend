import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import type { EmployeeConfirmationRequest } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmationRequest'
import type { HrConfirmationPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrConfirmationPolicyDetail'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import type { HrPolicyDesignation } from '@/infrastructure/orm/sqlize/models/HrPolicyDesignation'
import type { HrPolicyMetadata } from '@/infrastructure/orm/sqlize/models/HrPolicyMetadata'
import type { OnboardingBatch } from '@/infrastructure/orm/sqlize/models/OnboardingBatch'

/** The tables the Confirmation use case reads and writes. */
export type TMySqlConfirmationDataRepoPort = {
  approvalWorkflow: typeof ApprovalWorkflow
  designation: typeof Designation
  employee: typeof Employee
  employeeConfirmation: typeof EmployeeConfirmation
  employeeConfirmationRequest: typeof EmployeeConfirmationRequest
  hrConfirmationPolicyDetail: typeof HrConfirmationPolicyDetail
  hrPolicy: typeof HrPolicy
  hrPolicyDesignation: typeof HrPolicyDesignation
  hrPolicyMetadata: typeof HrPolicyMetadata
  onboardingBatch: typeof OnboardingBatch
}
