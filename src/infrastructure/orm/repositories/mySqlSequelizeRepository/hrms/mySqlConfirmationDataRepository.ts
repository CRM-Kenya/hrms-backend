import { TMySqlConfirmationDataRepoPort } from '@/application/port/mysql/hrms/mySqlConfirmationDataRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import { EmployeeConfirmationRequest } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmationRequest'
import { HrConfirmationPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrConfirmationPolicyDetail'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrPolicyDesignation } from '@/infrastructure/orm/sqlize/models/HrPolicyDesignation'
import { HrPolicyMetadata } from '@/infrastructure/orm/sqlize/models/HrPolicyMetadata'
import { OnboardingBatch } from '@/infrastructure/orm/sqlize/models/OnboardingBatch'

export const mySqlConfirmationDataRepository: TMySqlConfirmationDataRepoPort = {
  approvalWorkflow: ApprovalWorkflow,
  designation: Designation,
  employee: Employee,
  employeeConfirmation: EmployeeConfirmation,
  employeeConfirmationRequest: EmployeeConfirmationRequest,
  hrConfirmationPolicyDetail: HrConfirmationPolicyDetail,
  hrPolicy: HrPolicy,
  hrPolicyDesignation: HrPolicyDesignation,
  hrPolicyMetadata: HrPolicyMetadata,
  onboardingBatch: OnboardingBatch,
}
