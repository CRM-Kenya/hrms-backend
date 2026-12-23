import { TMySqlSurveyDataRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyDataRepoPort'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'

export const mySqlSurveyDataRepository: TMySqlSurveyDataRepoPort = {
  survey: Survey,
}
