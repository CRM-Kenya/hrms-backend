import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import type { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'
import type { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import type { SurveyQuestionJobRole } from '@/infrastructure/orm/sqlize/models/SurveyQuestionJobRole'

/** The tables the SurveyQuestion use case reads and writes. */
export type TMySqlSurveyQuestionDataRepoPort = {
  mJobRoles: typeof MJobRoles
  mSurveyQuestionCategory: typeof MSurveyQuestionCategory
  surveyQuestion: typeof SurveyQuestion
  surveyQuestionJobRole: typeof SurveyQuestionJobRole
}
