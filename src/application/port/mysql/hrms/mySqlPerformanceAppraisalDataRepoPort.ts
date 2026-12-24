import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import type { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import type { PfPip } from '@/infrastructure/orm/sqlize/models/PfPip'
import type { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'
import type { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

/** The tables the PerformanceAppraisal use case reads and writes. */
export type TMySqlPerformanceAppraisalDataRepoPort = {
  employee: typeof Employee
  pfAppraisal: typeof PfAppraisal
  pfCycle: typeof PfCycle
  pfMyObjective: typeof PfMyObjective
  pfPip: typeof PfPip
  pfReview: typeof PfReview
  pfSetting: typeof PfSetting
}
