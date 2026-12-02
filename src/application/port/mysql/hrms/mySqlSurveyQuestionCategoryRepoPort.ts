import { FindAndCountOptions } from 'sequelize'
import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsSurveyCategoriesBody,
  PutApiV1HrmsSurveyCategoriesIdBody,
} from '@/domain/types/models/api.schemas'
import { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'

export type mySqlSurveyQuestionCategoryRepoPort<T> = {
  create: (input: PostApiV1HrmsSurveyCategoriesBody, transaction: T) => Promise<MSurveyQuestionCategory>
  edit: (id: number, input: PutApiV1HrmsSurveyCategoriesIdBody, transaction: T) => Promise<void>
  list: (options: FindAndCountOptions) => Promise<{ rows: MSurveyQuestionCategory[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<MSurveyQuestionCategory | null>
  findByTitle: (title: string, transaction: T, excludeId?: number) => Promise<MSurveyQuestionCategory | null>
  listActive: (transaction: T) => Promise<MSurveyQuestionCategory[]>
  questionCounts: (categoryIds: number[], transaction: T) => Promise<Map<number, number>>
  delete: (id: number, transaction: T) => Promise<number>
}
