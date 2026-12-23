import { TMySqlOnboardingDataRepoPort } from '@/application/port/mysql/hrms/mySqlOnboardingDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import { HrConfirmationPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrConfirmationPolicyDetail'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { OnboardingApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingApplicant'
import { OnboardingBatch } from '@/infrastructure/orm/sqlize/models/OnboardingBatch'
import { OnboardingBatchApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingBatchApplicant'
import { OnboardingTemplate } from '@/infrastructure/orm/sqlize/models/OnboardingTemplate'
import { OnboardingTemplateActivity } from '@/infrastructure/orm/sqlize/models/OnboardingTemplateActivity'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlOnboardingDataRepository: TMySqlOnboardingDataRepoPort = {
  department: Department,
  designation: Designation,
  employee: Employee,
  employeeConfirmation: EmployeeConfirmation,
  hrConfirmationPolicyDetail: HrConfirmationPolicyDetail,
  hrPolicy: HrPolicy,
  mCity: MCity,
  mCountries: MCountries,
  mJobRoles: MJobRoles,
  mOffices: MOffices,
  mState: MState,
  onboardingApplicant: OnboardingApplicant,
  onboardingBatch: OnboardingBatch,
  onboardingBatchApplicant: OnboardingBatchApplicant,
  onboardingTemplate: OnboardingTemplate,
  onboardingTemplateActivity: OnboardingTemplateActivity,
  organization: Organization,
}
