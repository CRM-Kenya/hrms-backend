import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TSort, TWhereClause } from '@/domain/types/globalTypes'
import { PostApiV1HrmsSurveysBody, PutApiV1HrmsSurveysIdBody } from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlSurveyRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyRepoPort'
import { mySqlSurveyQuestionAssignmentRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionAssignmentRepoPort'
import { mySqlSurveyAdministrationRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyAdministrationRepoPort'
import { mySqlSurveyParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyParticipantRepoPort'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import type { Survey } from '@/infrastructure/orm/sqlize/models/Survey'
import {
  ensureSurveyExists,
  listAdministrationsWithDetails,
  SURVEY_STATUS,
  surveyQuestionsInclude,
} from '@/application/useCase/hrms/surveyCommon'
import { mySqlSurveyDataRepository as surveyData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyDataRepository'

export const surveyCreateUseCase = async (
  input: PostApiV1HrmsSurveysBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
) => {
  const survey = await surveyRepo.create(
    {
      title: input.title.trim(),
      description: input.description ?? null,
      status: input.status ?? SURVEY_STATUS.DRAFT,
      is_active: input.is_active ?? 1,
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: survey.id }
}

export const surveyEditUseCase = async (
  id: number,
  input: PutApiV1HrmsSurveysIdBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'edit' | 'getSingle'>,
  transaction: Transaction,
) => {
  const survey = await ensureSurveyExists(id, surveyRepo, transaction)
  await surveyRepo.edit(
    id,
    {
      title: input.title.trim(),
      description: input.description ?? null,
      status: input.status ?? survey.status,
      is_active: input.is_active ?? 1,
      updated_by: input.updated_by,
    },
    transaction,
  )
  return { success: true }
}

export const surveyListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  is_active: string,
  status: string,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'list' | 'countsBySurveys'>,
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
  if (status !== '' && status !== undefined) {
    whereClause[Op.and].push({ status })
  }

  const updatedList: string[] = Object.keys(surveyData.survey.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )

  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    surveyRepo,
    transaction,
    [],
    '',
    '',
    '',
    whereClause,
  )
  // questions added, times administered and completed responses of each survey (list columns)
  const counts = new Map(
    (await surveyRepo.countsBySurveys(result.rows.map((r: Survey) => r.id), transaction)).map((c) => [c.survey_id, c]),
  )
  return {
    ...result,
    rows: result.rows.map((r: Survey) => ({
      ...r.toJSON(),
      question_count: counts.get(r.id)?.question_count ?? 0,
      administration_count: counts.get(r.id)?.administration_count ?? 0,
      response_count: counts.get(r.id)?.response_count ?? 0,
    })),
  }
}

export const getSingleSurveyUseCase = async (
  id: number,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey'>,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'listBySurvey'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'listByAdministrations' | 'findReferences'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countsByAdministrations'>,
  transaction: Transaction,
) => {
  const survey = await ensureSurveyExists(id, surveyRepo, transaction)
  const questions = await assignmentRepo.listBySurvey(id, surveyQuestionsInclude(), transaction)
  const administrations = await listAdministrationsWithDetails(
    await administrationRepo.listBySurvey(id, transaction),
    participantRepo,
    responseRepo,
    transaction,
  )
  return { ...survey.toJSON(), questions, administrations }
}

export const surveyDeleteUseCase = async (
  id: number,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'delete' | 'getSingle' | 'clearCopiedFrom' | 'countExitActivities'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'deleteBySurvey'>,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'listBySurvey' | 'deleteBySurvey'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'deleteByAdministrations'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countBySurvey'>,
  transaction: Transaction,
) => {
  await ensureSurveyExists(id, surveyRepo, transaction)
  const responseCount = await responseRepo.countBySurvey(id, transaction)
  if (responseCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey has employee responses and cannot be deleted' },
      description: `Survey ${id} has ${responseCount} response(s)`,
    })
  }
  const exitActivityCount = await surveyRepo.countExitActivities(id, transaction)
  if (exitActivityCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey is used by exit activities and cannot be deleted' },
      description: `Survey ${id} is used by ${exitActivityCount} exit activity(ies)`,
    })
  }
  const administrationIds = (await administrationRepo.listBySurvey(id, transaction)).map((a) => a.id)
  await participantRepo.deleteByAdministrations(administrationIds, transaction)
  await administrationRepo.deleteBySurvey(id, transaction)
  await assignmentRepo.deleteBySurvey(id, transaction)
  await surveyRepo.clearCopiedFrom(id, transaction)
  await surveyRepo.delete(id, transaction)
  return { success: true }
}

