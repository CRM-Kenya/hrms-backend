import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the OnboardingCommon use case reads and writes. */
export type TMySqlOnboardingCommonDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
}
