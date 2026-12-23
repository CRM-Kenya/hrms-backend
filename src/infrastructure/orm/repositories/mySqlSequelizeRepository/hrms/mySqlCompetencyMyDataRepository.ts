import { TMySqlCompetencyMyDataRepoPort } from '@/application/port/mysql/hrms/mySqlCompetencyMyDataRepoPort'
import { CpAssessment } from '@/infrastructure/orm/sqlize/models/CpAssessment'
import { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpReviewRequest } from '@/infrastructure/orm/sqlize/models/CpReviewRequest'
import { CpReviewRequestItem } from '@/infrastructure/orm/sqlize/models/CpReviewRequestItem'

export const mySqlCompetencyMyDataRepository: TMySqlCompetencyMyDataRepoPort = {
  cpAssessment: CpAssessment,
  cpCategory: CpCategory,
  cpCompetency: CpCompetency,
  cpReviewRequest: CpReviewRequest,
  cpReviewRequestItem: CpReviewRequestItem,
}
