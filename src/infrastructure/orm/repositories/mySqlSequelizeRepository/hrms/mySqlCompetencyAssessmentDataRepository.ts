import { TMySqlCompetencyAssessmentDataRepoPort } from '@/application/port/mysql/hrms/mySqlCompetencyAssessmentDataRepoPort'
import { CpAssessment } from '@/infrastructure/orm/sqlize/models/CpAssessment'
import { CpAssessmentItem } from '@/infrastructure/orm/sqlize/models/CpAssessmentItem'
import { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpReviewRequest } from '@/infrastructure/orm/sqlize/models/CpReviewRequest'
import { CpReviewRequestItem } from '@/infrastructure/orm/sqlize/models/CpReviewRequestItem'
import { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import { CpSavedAnalysis } from '@/infrastructure/orm/sqlize/models/CpSavedAnalysis'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlCompetencyAssessmentDataRepository: TMySqlCompetencyAssessmentDataRepoPort = {
  cpAssessment: CpAssessment,
  cpAssessmentItem: CpAssessmentItem,
  cpCategory: CpCategory,
  cpCompetency: CpCompetency,
  cpReviewRequest: CpReviewRequest,
  cpReviewRequestItem: CpReviewRequestItem,
  cpRoleCompetency: CpRoleCompetency,
  cpSavedAnalysis: CpSavedAnalysis,
  employee: Employee,
}
