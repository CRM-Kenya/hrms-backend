import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TSort, TWhereClause } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsSurveyCategoriesBody,
  PutApiV1HrmsSurveyCategoriesIdBody,
} from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlSurveyQuestionCategoryRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionCategoryRepoPort'
import { mySqlSurveyQuestionRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionRepoPort'
import type { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'
import { mySqlSurveyQuestionCategoryDataRepository as surveyQuestionCategoryData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyQuestionCategoryDataRepository'

const ensureUniqueCategoryTitle = async (
  title: string,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'findByTitle'>,
  transaction: Transaction,
  excludeId?: number,
) => {
  const existing = await categoryRepo.findByTitle(title, transaction, excludeId)
  if (existing) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey question category with this title already exists' },
      description: `Survey question category "${title}" already exists`,
    })
  }
}

const ensureCategoryExists = async (
  id: number,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const category = await categoryRepo.getSingle(id, [], transaction)
  if (!category) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Survey question category not found' },
      description: `Survey question category ${id} not found`,
    })
  }
  return category
}

export const surveyQuestionCategoryCreateUseCase = async (
  input: PostApiV1HrmsSurveyCategoriesBody,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'create' | 'findByTitle'>,
  transaction: Transaction,
) => {
  const title = input.title.trim()
  await ensureUniqueCategoryTitle(title, categoryRepo, transaction)
  const category = await categoryRepo.create(
    {
      title,
      description: input.description ?? null,
      is_active: input.is_active ?? 1,
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: category.id }
}

export const surveyQuestionCategoryEditUseCase = async (
  id: number,
  input: PutApiV1HrmsSurveyCategoriesIdBody,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'edit' | 'findByTitle' | 'getSingle'>,
  transaction: Transaction,
) => {
  await ensureCategoryExists(id, categoryRepo, transaction)
  const title = input.title.trim()
  await ensureUniqueCategoryTitle(title, categoryRepo, transaction, id)
  await categoryRepo.edit(
    id,
    {
      title,
      description: input.description ?? null,
      is_active: input.is_active ?? 1,
      updated_by: input.updated_by,
    },
    transaction,
  )
  return { success: true }
}

export const surveyQuestionCategoryListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  is_active: string,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'list' | 'questionCounts'>,
  transaction: Transaction,
) => {
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const whereClause: TWhereClause = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) {
    whereClause[Op.and].push({ is_active: Number(is_active) })
  }

  const updatedList: string[] = Object.keys(surveyQuestionCategoryData.mSurveyQuestionCategory.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )

  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    categoryRepo,
    transaction,
    [],
    '',
    '',
    '',
    whereClause,
  )
  // number of library questions in each category (list column)
  const counts = await categoryRepo.questionCounts(result.rows.map((r: MSurveyQuestionCategory) => r.id), transaction)
  return {
    ...result,
    rows: result.rows.map((r: MSurveyQuestionCategory) => ({ ...r.toJSON(), question_count: counts.get(r.id) ?? 0 })),
  }
}

export const surveyQuestionCategoryActiveListUseCase = async (
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'listActive'>,
  transaction: Transaction,
) => {
  return categoryRepo.listActive(transaction)
}

export const getSingleSurveyQuestionCategoryUseCase = async (
  id: number,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  return ensureCategoryExists(id, categoryRepo, transaction)
}

export const surveyQuestionCategoryDeleteUseCase = async (
  id: number,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'delete' | 'getSingle'>,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'countByCategory'>,
  transaction: Transaction,
) => {
  await ensureCategoryExists(id, categoryRepo, transaction)
  const questionCount = await questionRepo.countByCategory(id, transaction)
  if (questionCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey question category has questions and cannot be deleted' },
      description: `Survey question category ${id} has ${questionCount} question(s)`,
    })
  }
  await categoryRepo.delete(id, transaction)
  return { success: true }
}
