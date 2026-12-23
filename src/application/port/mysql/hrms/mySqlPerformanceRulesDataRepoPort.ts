import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import type { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import type { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

/** The tables the PerformanceRules use case reads and writes. */
export type TMySqlPerformanceRulesDataRepoPort = {
  pfCycle: typeof PfCycle
  pfMyObjective: typeof PfMyObjective
  pfSetting: typeof PfSetting
}
