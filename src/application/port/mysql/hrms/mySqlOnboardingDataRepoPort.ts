import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import type { HrConfirmationPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrConfirmationPolicyDetail'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import type { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import type { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import type { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import type { MState } from '@/infrastructure/orm/sqlize/models/MState'
import type { OnboardingApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingApplicant'
import type { OnboardingBatch } from '@/infrastructure/orm/sqlize/models/OnboardingBatch'
import type { OnboardingBatchApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingBatchApplicant'
import type { OnboardingTemplate } from '@/infrastructure/orm/sqlize/models/OnboardingTemplate'
import type { OnboardingTemplateActivity } from '@/infrastructure/orm/sqlize/models/OnboardingTemplateActivity'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the Onboarding use case reads and writes. */
export type TMySqlOnboardingDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  employeeConfirmation: typeof EmployeeConfirmation
  hrConfirmationPolicyDetail: typeof HrConfirmationPolicyDetail
  hrPolicy: typeof HrPolicy
  mCity: typeof MCity
  mCountries: typeof MCountries
  mJobRoles: typeof MJobRoles
  mOffices: typeof MOffices
  mState: typeof MState
  onboardingApplicant: typeof OnboardingApplicant
  onboardingBatch: typeof OnboardingBatch
  onboardingBatchApplicant: typeof OnboardingBatchApplicant
  onboardingTemplate: typeof OnboardingTemplate
  onboardingTemplateActivity: typeof OnboardingTemplateActivity
  organization: typeof Organization
}
