import { TMySqlPerformanceEvaluationDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceEvaluationDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { PfEvaluation } from '@/infrastructure/orm/sqlize/models/PfEvaluation'
import { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'

export const mySqlPerformanceEvaluationDataRepository: TMySqlPerformanceEvaluationDataRepoPort = {
  employee: Employee,
  pfAppraisal: PfAppraisal,
  pfCycle: PfCycle,
  pfEvaluation: PfEvaluation,
  pfReview: PfReview,
}
