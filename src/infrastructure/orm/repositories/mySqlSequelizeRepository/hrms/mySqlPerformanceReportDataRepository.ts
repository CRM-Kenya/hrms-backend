import { TMySqlPerformanceReportDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceReportDataRepoPort'
import { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'

export const mySqlPerformanceReportDataRepository: TMySqlPerformanceReportDataRepoPort = {
  pfAppraisal: PfAppraisal,
  pfCycle: PfCycle,
  pfMyObjective: PfMyObjective,
}
