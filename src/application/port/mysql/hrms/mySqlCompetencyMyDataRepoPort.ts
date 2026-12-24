import type { CpAssessment } from '@/infrastructure/orm/sqlize/models/CpAssessment'
import type { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import type { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import type { CpReviewRequest } from '@/infrastructure/orm/sqlize/models/CpReviewRequest'
import type { CpReviewRequestItem } from '@/infrastructure/orm/sqlize/models/CpReviewRequestItem'

/** The tables the CompetencyMy use case reads and writes. */
export type TMySqlCompetencyMyDataRepoPort = {
  cpAssessment: typeof CpAssessment
  cpCategory: typeof CpCategory
  cpCompetency: typeof CpCompetency
  cpReviewRequest: typeof CpReviewRequest
  cpReviewRequestItem: typeof CpReviewRequestItem
}
