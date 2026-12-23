import { TMySqlPerformanceRulesDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceRulesDataRepoPort'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

export const mySqlPerformanceRulesDataRepository: TMySqlPerformanceRulesDataRepoPort = {
  pfCycle: PfCycle,
  pfMyObjective: PfMyObjective,
  pfSetting: PfSetting,
}
