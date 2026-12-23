import type { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import type { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'

/** The tables the PerformanceReport use case reads and writes. */
export type TMySqlPerformanceReportDataRepoPort = {
  pfAppraisal: typeof PfAppraisal
  pfCycle: typeof PfCycle
  pfMyObjective: typeof PfMyObjective
}
