import { FindAndCountOptions } from 'sequelize'
import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsSurveysBody,
  PutApiV1HrmsSurveysIdBody,
  PutApiV1HrmsSurveysIdBodyStatus,
} from '@/domain/types/models/api.schemas'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'

export type mySqlSurveyRepoPort<T> = {
  create: (input: PostApiV1HrmsSurveysBody, transaction: T) => Promise<Survey>
  edit: (id: number, input: PutApiV1HrmsSurveysIdBody, transaction: T) => Promise<void>
  updateStatus: (
    id: number,
    status: PutApiV1HrmsSurveysIdBodyStatus,
    updatedBy: number | undefined,
    transaction: T,
  ) => Promise<void>
  setCopiedFrom: (id: number, sourceSurveyId: number, updatedBy: number | undefined, transaction: T) => Promise<void>
  list: (options: FindAndCountOptions) => Promise<{ rows: Survey[]; count: number }>
  getSingle: (id: number, include: TModuleIncluded<TModelsArray>, transaction: T) => Promise<Survey | null>
  clearCopiedFrom: (sourceSurveyId: number, transaction: T) => Promise<void>
  countExitActivities: (id: number, transaction: T) => Promise<number>
  countsBySurveys: (
    surveyIds: number[],
    transaction: T,
  ) => Promise<{ survey_id: number; question_count: number; administration_count: number; response_count: number }[]>
  delete: (id: number, transaction: T) => Promise<number>
}
