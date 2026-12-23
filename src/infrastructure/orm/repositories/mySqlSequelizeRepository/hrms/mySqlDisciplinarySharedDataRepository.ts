import { TMySqlDisciplinarySharedDataRepoPort } from '@/application/port/mysql/hrms/mySqlDisciplinarySharedDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'

export const mySqlDisciplinarySharedDataRepository: TMySqlDisciplinarySharedDataRepoPort = {
  department: Department,
  designation: Designation,
  employee: Employee,
  mOffices: MOffices,
}
