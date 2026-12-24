import { TMySqlPerformanceSharedObjectivesDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceSharedObjectivesDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import { PfObjective } from '@/infrastructure/orm/sqlize/models/PfObjective'

export const mySqlPerformanceSharedObjectivesDataRepository: TMySqlPerformanceSharedObjectivesDataRepoPort = {
  department: Department,
  employee: Employee,
  pfMyObjective: PfMyObjective,
  pfObjective: PfObjective,
}
