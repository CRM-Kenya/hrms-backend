import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TModelsArray, TModuleIncludedWithNested, TSort, TWhereClause } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsSurveyQuestionsBody,
  PutApiV1HrmsSurveyQuestionsIdBody,
} from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlSurveyQuestionRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionRepoPort'
import { mySqlSurveyQuestionCategoryRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionCategoryRepoPort'
import { mySqlSurveyQuestionAssignmentRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionAssignmentRepoPort'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import { SurveyQuestionJobRole } from '@/infrastructure/orm/sqlize/models/SurveyQuestionJobRole'
import { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { surveyBadRequest } from '@/application/useCase/hrms/surveyCommon'

const ANSWER_FORMAT_DROPDOWN = 'dropdown'

type TSurveyQuestionBody = PostApiV1HrmsSurveyQuestionsBody | PutApiV1HrmsSurveyQuestionsIdBody

const questionInclude = (): TModuleIncludedWithNested<TModelsArray> => [
  { model: MSurveyQuestionCategory, as: 'category', attributes: ['id', 'title'] },
  {
    model: SurveyQuestionJobRole,
    as: 'survey_question_job_roles',
    attributes: ['id', 'job_role_id'],
    include: [{ model: MJobRoles, as: 'job_role', attributes: ['id', 'name'] }],
  },
]

/**
 * dropdown questions keep a trimmed, de-duplicated list of options; other formats never store options.
 */
const normalizeQuestion = <T extends TSurveyQuestionBody>(input: T): T => {
  let options: string[] | null = null
  if (input.answer_format === ANSWER_FORMAT_DROPDOWN) {
    options = [...new Set((input.options ?? []).map((o) => o.trim()).filter(Boolean))]
    if (options.length < 2) {
      throw surveyBadRequest('At least 2 distinct options are required for dropdown questions')
    }
  }
  return {
    ...input,
    title: input.title.trim(),
    options,
    is_compulsory: input.is_compulsory ?? 0,
    is_active: input.is_active ?? 1,
  }
}

const ensureActiveCategory = async (
  categoryId: number,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const category = await categoryRepo.getSingle(categoryId, [], transaction)
  if (!category || Number(category.is_active) !== 1) {
    throw surveyBadRequest(`Survey question category ${categoryId} not found or inactive`)
  }
}

const validateJobRoles = async (
  jobRoleIds: number[] | undefined,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'findExistingJobRoleIds'>,
  transaction: Transaction,
) => {
  const ids = [...new Set(jobRoleIds ?? [])]
  const existing = new Set(await questionRepo.findExistingJobRoleIds(ids, transaction))
  const missing = ids.filter((id) => !existing.has(id))
  if (missing.length) {
    throw surveyBadRequest(`Invalid job role id(s): ${missing.join(', ')}`)
  }
  return ids
}

const ensureQuestionExists = async (
  id: number,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
  include: TModuleIncludedWithNested<TModelsArray> = [],
) => {
  const question = await questionRepo.getSingle(id, include, transaction)
  if (!question) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Survey question not found' },
      description: `Survey question ${id} not found`,
    })
  }
  return question
}

export const surveyQuestionCreateUseCase = async (
  input: PostApiV1HrmsSurveyQuestionsBody,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'create' | 'findExistingJobRoleIds' | 'replaceJobRoles'>,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const data = normalizeQuestion(input)
  await ensureActiveCategory(data.category_id, categoryRepo, transaction)
  const jobRoleIds = await validateJobRoles(data.job_role_ids, questionRepo, transaction)
  const question = await questionRepo.create(data, transaction)
  await questionRepo.replaceJobRoles(question.id, jobRoleIds, transaction)
  return { success: true, id: question.id }
}

export const surveyQuestionEditUseCase = async (
  id: number,
  input: PutApiV1HrmsSurveyQuestionsIdBody,
  questionRepo: Pick<
    mySqlSurveyQuestionRepoPort<Transaction>,
    'edit' | 'getSingle' | 'findExistingJobRoleIds' | 'replaceJobRoles'
  >,
  categoryRepo: Pick<mySqlSurveyQuestionCategoryRepoPort<Transaction>, 'getSingle'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countAnswersByQuestion'>,
  transaction: Transaction,
) => {
  const existing = await ensureQuestionExists(id, questionRepo, transaction)
  const data = normalizeQuestion(input)
  if (data.category_id !== existing.category_id) {
    await ensureActiveCategory(data.category_id, categoryRepo, transaction)
  }
  if (data.answer_format !== existing.answer_format) {
    const answerCount = await responseRepo.countAnswersByQuestion(id, transaction)
    if (answerCount > 0) {
      throw new HttpError({
        statusCode: StatusCodes.CONFLICT,
        message: { tag: 'Answer format cannot be changed after employees have answered the question' },
        description: `Survey question ${id} has ${answerCount} answer(s)`,
      })
    }
  }
  const jobRoleIds = await validateJobRoles(data.job_role_ids, questionRepo, transaction)
  await questionRepo.edit(id, data, transaction)
  await questionRepo.replaceJobRoles(id, jobRoleIds, transaction)
  return { success: true }
}

export const surveyQuestionListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  is_active: string,
  category_id: string,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'list'>,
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
  if (category_id !== '' && category_id !== undefined) {
    whereClause[Op.and].push({ category_id: Number(category_id) })
  }

  const updatedList: string[] = Object.keys(SurveyQuestion.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )

  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    questionRepo,
    transaction,
    questionInclude(),
    '',
    '',
    '',
    whereClause,
  )
}

export const surveyQuestionActiveListUseCase = async (
  categoryId: number | undefined,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'listActive'>,
  transaction: Transaction,
) => {
  return questionRepo.listActive(categoryId, questionInclude(), transaction)
}

export const getSingleSurveyQuestionUseCase = async (
  id: number,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  return ensureQuestionExists(id, questionRepo, transaction, questionInclude())
}

export const surveyQuestionDeleteUseCase = async (
  id: number,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'delete' | 'getSingle'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'countByQuestion'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countAnswersByQuestion'>,
  transaction: Transaction,
) => {
  await ensureQuestionExists(id, questionRepo, transaction)
  const usedCount = await assignmentRepo.countByQuestion(id, transaction)
  if (usedCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey question is used in surveys and cannot be deleted' },
      description: `Survey question ${id} is used in ${usedCount} survey(s)`,
    })
  }
  const answerCount = await responseRepo.countAnswersByQuestion(id, transaction)
  if (answerCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey question has employee answers and cannot be deleted' },
      description: `Survey question ${id} has ${answerCount} answer(s)`,
    })
  }
  await questionRepo.delete(id, transaction)
  return { success: true }
}
