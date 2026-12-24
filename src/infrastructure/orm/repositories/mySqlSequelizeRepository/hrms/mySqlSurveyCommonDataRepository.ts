import { TMySqlSurveyCommonDataRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyCommonDataRepoPort'
import { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'
import { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import { SurveyQuestionJobRole } from '@/infrastructure/orm/sqlize/models/SurveyQuestionJobRole'

export const mySqlSurveyCommonDataRepository: TMySqlSurveyCommonDataRepoPort = {
  mSurveyQuestionCategory: MSurveyQuestionCategory,
  surveyQuestion: SurveyQuestion,
  surveyQuestionJobRole: SurveyQuestionJobRole,
}
