import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import type { PfObjective } from '@/infrastructure/orm/sqlize/models/PfObjective'

/** The tables the PerformanceSharedObjectives use case reads and writes. */
export type TMySqlPerformanceSharedObjectivesDataRepoPort = {
  department: typeof Department
  employee: typeof Employee
  pfMyObjective: typeof PfMyObjective
  pfObjective: typeof PfObjective
}
