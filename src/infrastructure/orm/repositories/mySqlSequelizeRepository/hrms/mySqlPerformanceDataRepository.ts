import { TMySqlPerformanceDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { PfAchievement } from '@/infrastructure/orm/sqlize/models/PfAchievement'
import { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import { PfBacklog } from '@/infrastructure/orm/sqlize/models/PfBacklog'
import { PfBulkAction } from '@/infrastructure/orm/sqlize/models/PfBulkAction'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import { PfObjective } from '@/infrastructure/orm/sqlize/models/PfObjective'
import { PfPip } from '@/infrastructure/orm/sqlize/models/PfPip'
import { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'
import { PfScore } from '@/infrastructure/orm/sqlize/models/PfScore'
import { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

export const mySqlPerformanceDataRepository: TMySqlPerformanceDataRepoPort = {
  department: Department,
  employee: Employee,
  organization: Organization,
  pfAchievement: PfAchievement,
  pfAppraisal: PfAppraisal,
  pfBacklog: PfBacklog,
  pfBulkAction: PfBulkAction,
  pfCycle: PfCycle,
  pfMyObjective: PfMyObjective,
  pfObjective: PfObjective,
  pfPip: PfPip,
  pfReview: PfReview,
  pfScore: PfScore,
  pfSetting: PfSetting,
}
