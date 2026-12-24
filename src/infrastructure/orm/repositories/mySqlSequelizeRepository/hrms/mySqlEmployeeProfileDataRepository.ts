import { TMySqlEmployeeProfileDataRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { MNationality } from '@/infrastructure/orm/sqlize/models/MNationality'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'

export const mySqlEmployeeProfileDataRepository: TMySqlEmployeeProfileDataRepoPort = {
  department: Department,
  designation: Designation,
  mCountries: MCountries,
  mJobRoles: MJobRoles,
  mNationality: MNationality,
  mOffices: MOffices,
  mState: MState,
}
