import type { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'
import type { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import type { SurveyQuestionJobRole } from '@/infrastructure/orm/sqlize/models/SurveyQuestionJobRole'

/** The tables the SurveyCommon use case reads and writes. */
export type TMySqlSurveyCommonDataRepoPort = {
  mSurveyQuestionCategory: typeof MSurveyQuestionCategory
  surveyQuestion: typeof SurveyQuestion
  surveyQuestionJobRole: typeof SurveyQuestionJobRole
}
