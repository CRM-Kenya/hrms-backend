import type { CpAssessment } from '@/infrastructure/orm/sqlize/models/CpAssessment'
import type { CpAssessmentItem } from '@/infrastructure/orm/sqlize/models/CpAssessmentItem'
import type { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import type { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import type { CpReviewRequest } from '@/infrastructure/orm/sqlize/models/CpReviewRequest'
import type { CpReviewRequestItem } from '@/infrastructure/orm/sqlize/models/CpReviewRequestItem'
import type { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import type { CpSavedAnalysis } from '@/infrastructure/orm/sqlize/models/CpSavedAnalysis'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the CompetencyAssessment use case reads and writes. */
export type TMySqlCompetencyAssessmentDataRepoPort = {
  cpAssessment: typeof CpAssessment
  cpAssessmentItem: typeof CpAssessmentItem
  cpCategory: typeof CpCategory
  cpCompetency: typeof CpCompetency
  cpReviewRequest: typeof CpReviewRequest
  cpReviewRequestItem: typeof CpReviewRequestItem
  cpRoleCompetency: typeof CpRoleCompetency
  cpSavedAnalysis: typeof CpSavedAnalysis
  employee: typeof Employee
}
