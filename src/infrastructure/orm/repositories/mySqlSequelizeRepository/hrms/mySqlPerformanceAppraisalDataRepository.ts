import { TMySqlPerformanceAppraisalDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceAppraisalDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import { PfPip } from '@/infrastructure/orm/sqlize/models/PfPip'
import { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'
import { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

export const mySqlPerformanceAppraisalDataRepository: TMySqlPerformanceAppraisalDataRepoPort = {
  employee: Employee,
  pfAppraisal: PfAppraisal,
  pfCycle: PfCycle,
  pfMyObjective: PfMyObjective,
  pfPip: PfPip,
  pfReview: PfReview,
  pfSetting: PfSetting,
}
