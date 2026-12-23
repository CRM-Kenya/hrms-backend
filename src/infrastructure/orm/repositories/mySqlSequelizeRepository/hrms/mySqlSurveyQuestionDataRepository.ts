import { TMySqlSurveyQuestionDataRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionDataRepoPort'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'
import { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import { SurveyQuestionJobRole } from '@/infrastructure/orm/sqlize/models/SurveyQuestionJobRole'

export const mySqlSurveyQuestionDataRepository: TMySqlSurveyQuestionDataRepoPort = {
  mJobRoles: MJobRoles,
  mSurveyQuestionCategory: MSurveyQuestionCategory,
  surveyQuestion: SurveyQuestion,
  surveyQuestionJobRole: SurveyQuestionJobRole,
}
