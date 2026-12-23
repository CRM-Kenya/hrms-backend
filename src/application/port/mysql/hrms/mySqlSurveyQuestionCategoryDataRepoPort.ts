import type { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'

/** The tables the SurveyQuestionCategory use case reads and writes. */
export type TMySqlSurveyQuestionCategoryDataRepoPort = {
  mSurveyQuestionCategory: typeof MSurveyQuestionCategory
}
