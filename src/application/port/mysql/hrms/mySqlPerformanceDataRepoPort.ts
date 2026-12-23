import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import type { PfAchievement } from '@/infrastructure/orm/sqlize/models/PfAchievement'
import type { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import type { PfBacklog } from '@/infrastructure/orm/sqlize/models/PfBacklog'
import type { PfBulkAction } from '@/infrastructure/orm/sqlize/models/PfBulkAction'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import type { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import type { PfObjective } from '@/infrastructure/orm/sqlize/models/PfObjective'
import type { PfPip } from '@/infrastructure/orm/sqlize/models/PfPip'
import type { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'
import type { PfScore } from '@/infrastructure/orm/sqlize/models/PfScore'
import type { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

/** The tables the Performance use case reads and writes. */
export type TMySqlPerformanceDataRepoPort = {
  department: typeof Department
  employee: typeof Employee
  organization: typeof Organization
  pfAchievement: typeof PfAchievement
  pfAppraisal: typeof PfAppraisal
  pfBacklog: typeof PfBacklog
  pfBulkAction: typeof PfBulkAction
  pfCycle: typeof PfCycle
  pfMyObjective: typeof PfMyObjective
  pfObjective: typeof PfObjective
  pfPip: typeof PfPip
  pfReview: typeof PfReview
  pfScore: typeof PfScore
  pfSetting: typeof PfSetting
}
