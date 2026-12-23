import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import type { PfEvaluation } from '@/infrastructure/orm/sqlize/models/PfEvaluation'
import type { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'

/** The tables the PerformanceEvaluation use case reads and writes. */
export type TMySqlPerformanceEvaluationDataRepoPort = {
  employee: typeof Employee
  pfAppraisal: typeof PfAppraisal
  pfCycle: typeof PfCycle
  pfEvaluation: typeof PfEvaluation
  pfReview: typeof PfReview
}
