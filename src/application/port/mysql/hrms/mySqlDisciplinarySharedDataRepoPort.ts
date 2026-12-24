import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'

/** The tables the DisciplinaryShared use case reads and writes. */
export type TMySqlDisciplinarySharedDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  mOffices: typeof MOffices
}
