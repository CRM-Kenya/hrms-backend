import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import type { MNationality } from '@/infrastructure/orm/sqlize/models/MNationality'
import type { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import type { MState } from '@/infrastructure/orm/sqlize/models/MState'

/** The tables the EmployeeProfile use case reads and writes. */
export type TMySqlEmployeeProfileDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  mCountries: typeof MCountries
  mJobRoles: typeof MJobRoles
  mNationality: typeof MNationality
  mOffices: typeof MOffices
  mState: typeof MState
}
