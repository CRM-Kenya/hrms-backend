import { TMySqlSurveyQuestionCategoryDataRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionCategoryDataRepoPort'
import { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'

export const mySqlSurveyQuestionCategoryDataRepository: TMySqlSurveyQuestionCategoryDataRepoPort = {
  mSurveyQuestionCategory: MSurveyQuestionCategory,
}
