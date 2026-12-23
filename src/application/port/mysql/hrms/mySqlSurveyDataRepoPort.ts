import type { Survey } from '@/infrastructure/orm/sqlize/models/Survey'

/** The tables the Survey use case reads and writes. */
export type TMySqlSurveyDataRepoPort = {
  survey: typeof Survey
}
