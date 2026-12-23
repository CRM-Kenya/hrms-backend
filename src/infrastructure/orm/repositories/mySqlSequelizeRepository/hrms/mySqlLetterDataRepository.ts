import { TMySqlLetterDataRepoPort } from '@/application/port/mysql/hrms/mySqlLetterDataRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { OnboardingApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingApplicant'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { Template } from '@/infrastructure/orm/sqlize/models/Template'

export const mySqlLetterDataRepository: TMySqlLetterDataRepoPort = {
  approvalWorkflow: ApprovalWorkflow,
  department: Department,
  designation: Designation,
  employee: Employee,
  hrGeneratedLetter: HrGeneratedLetter,
  hrLetterTemplate: HrLetterTemplate,
  mCity: MCity,
  mCountries: MCountries,
  mJobRoles: MJobRoles,
  mOffices: MOffices,
  mState: MState,
  onboardingApplicant: OnboardingApplicant,
  organization: Organization,
  template: Template,
}
