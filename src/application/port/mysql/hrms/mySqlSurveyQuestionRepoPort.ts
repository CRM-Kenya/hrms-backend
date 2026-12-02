import { FindAndCountOptions } from 'sequelize'
import { TModelsArray, TModuleIncluded, TModuleIncludedWithNested } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsSurveyQuestionsBody,
  PutApiV1HrmsSurveyQuestionsIdBody,
} from '@/domain/types/models/api.schemas'
import { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'

export type mySqlSurveyQuestionRepoPort<T> = {
  create: (input: PostApiV1HrmsSurveyQuestionsBody, transaction: T) => Promise<SurveyQuestion>
  edit: (id: number, input: PutApiV1HrmsSurveyQuestionsIdBody, transaction: T) => Promise<void>
  list: (options: FindAndCountOptions) => Promise<{ rows: SurveyQuestion[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray> | TModuleIncludedWithNested<TModelsArray>,
    transaction: T,
  ) => Promise<SurveyQuestion | null>
  listActive: (
    categoryId: number | undefined,
    include: TModuleIncluded<TModelsArray> | TModuleIncludedWithNested<TModelsArray>,
    transaction: T,
  ) => Promise<SurveyQuestion[]>
  findActiveByIds: (ids: number[], transaction: T) => Promise<SurveyQuestion[]>
  findExistingJobRoleIds: (jobRoleIds: number[], transaction: T) => Promise<number[]>
  replaceJobRoles: (questionId: number, jobRoleIds: number[], transaction: T) => Promise<void>
  countByCategory: (categoryId: number, transaction: T) => Promise<number>
  delete: (id: number, transaction: T) => Promise<number>
}
