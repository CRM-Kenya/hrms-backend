import type { CpBulkAction } from '@/infrastructure/orm/sqlize/models/CpBulkAction'
import type { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import type { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import type { CpSetting } from '@/infrastructure/orm/sqlize/models/CpSetting'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the CompetencyShared use case reads and writes. */
export type TMySqlCompetencySharedDataRepoPort = {
  cpBulkAction: typeof CpBulkAction
  cpCompetency: typeof CpCompetency
  cpRoleCompetency: typeof CpRoleCompetency
  cpSetting: typeof CpSetting
  employee: typeof Employee
}
