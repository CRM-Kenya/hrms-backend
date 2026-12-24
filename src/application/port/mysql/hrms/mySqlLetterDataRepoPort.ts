import type { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import type { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import type { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import type { MState } from '@/infrastructure/orm/sqlize/models/MState'
import type { OnboardingApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingApplicant'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import type { Template } from '@/infrastructure/orm/sqlize/models/Template'

/** The tables the Letter use case reads and writes. */
export type TMySqlLetterDataRepoPort = {
  approvalWorkflow: typeof ApprovalWorkflow
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  hrGeneratedLetter: typeof HrGeneratedLetter
  hrLetterTemplate: typeof HrLetterTemplate
  mCity: typeof MCity
  mCountries: typeof MCountries
  mJobRoles: typeof MJobRoles
  mOffices: typeof MOffices
  mState: typeof MState
  onboardingApplicant: typeof OnboardingApplicant
  organization: typeof Organization
  template: typeof Template
}
