import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsSurveysIdAdministrationsBody,
  PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItem,
  PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType,
  PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody,
} from '@/domain/types/models/api.schemas'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlSurveyRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyRepoPort'
import { mySqlSurveyAdministrationRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyAdministrationRepoPort'
import { mySqlSurveyParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyParticipantRepoPort'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import {
  ensureSurveyExists,
  getAdministrationStatus,
  listAdministrationsWithDetails,
  SURVEY_STATUS,
  surveyAnswerValue,
  surveyBadRequest,
} from '@/application/useCase/hrms/surveyCommon'

const PARTICIPANT_TYPE_SELECTED = 'selected'

type TAdministrationBody =
  | PostApiV1HrmsSurveysIdAdministrationsBody
  | PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody

const ensureAdministrationExists = async (
  surveyId: number,
  administrationId: number,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const administration = await administrationRepo.getSingle(administrationId, transaction)
  if (!administration || administration.survey_id !== surveyId) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Survey administration not found' },
      description: `Administration ${administrationId} of survey ${surveyId} not found`,
    })
  }
  return administration
}

const uniqueParticipants = (participants: PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItem[]) => {
  const seen = new Set<string>()
  return participants.filter((p) => {
    const key = `${p.target_type}:${p.target_id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Validates duration and participants of an administration body and returns the participants to store.
 */
const validateAdministration = async (
  input: TAdministrationBody,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'findReferences'>,
  transaction: Transaction,
) => {
  if (input.end_date < input.start_date) {
    throw surveyBadRequest('End date must be on or after start date')
  }
  if (input.participant_type !== PARTICIPANT_TYPE_SELECTED) return []

  const participants = uniqueParticipants(input.participants ?? [])
  if (!participants.length) {
    throw surveyBadRequest('Select at least one participant when participant type is selected')
  }
  const idsByType = new Map<PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType, number[]>()
  for (const p of participants) {
    idsByType.set(p.target_type, [...(idsByType.get(p.target_type) ?? []), p.target_id])
  }
  for (const [targetType, ids] of idsByType) {
    const existing = new Set((await participantRepo.findReferences(targetType, ids, transaction)).map((r) => r.id))
    const missing = ids.filter((id) => !existing.has(id))
    if (missing.length) {
      throw surveyBadRequest(`Invalid ${targetType} id(s): ${missing.join(', ')}`)
    }
  }
  return participants
}

const ensureSurveyCanBeAdministered = (survey: { id: number; status: string }) => {
  if (survey.status === SURVEY_STATUS.CLOSED) {
    throw surveyBadRequest('Survey is closed and cannot be administered')
  }
}

export const surveyAdministrationListUseCase = async (
  surveyId: number,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'listBySurvey'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'listByAdministrations' | 'findReferences'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countsByAdministrations'>,
  transaction: Transaction,
) => {
  await ensureSurveyExists(surveyId, surveyRepo, transaction)
  const administrations = await administrationRepo.listBySurvey(surveyId, transaction)
  return listAdministrationsWithDetails(administrations, participantRepo, responseRepo, transaction)
}

export const getSurveyAdministrationUseCase = async (
  surveyId: number,
  administrationId: number,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingle'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'listByAdministrations' | 'findReferences'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countsByAdministrations'>,
  transaction: Transaction,
) => {
  const administration = await ensureAdministrationExists(surveyId, administrationId, administrationRepo, transaction)
  const [details] = await listAdministrationsWithDetails([administration], participantRepo, responseRepo, transaction)
  return details
}

export const surveyAdministrationCreateUseCase = async (
  surveyId: number,
  input: PostApiV1HrmsSurveysIdAdministrationsBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle' | 'updateStatus'>,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'create'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'replace' | 'findReferences'>,
  transaction: Transaction,
) => {
  const survey = await ensureSurveyExists(surveyId, surveyRepo, transaction)
  ensureSurveyCanBeAdministered(survey)
  const participants = await validateAdministration(input, participantRepo, transaction)

  const administration = await administrationRepo.create(
    surveyId,
    { ...input, is_anonymous: input.is_anonymous ?? 0 },
    getAdministrationStatus(input),
    transaction,
  )
  await participantRepo.replace(administration.id, participants, input.created_by, transaction)

  if (survey.status === SURVEY_STATUS.DRAFT) {
    await surveyRepo.updateStatus(surveyId, SURVEY_STATUS.ACTIVE, input.created_by, transaction)
  }
  return { success: true, id: administration.id }
}

export const surveyAdministrationEditUseCase = async (
  surveyId: number,
  administrationId: number,
  input: PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingle' | 'edit'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'replace' | 'findReferences'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countByAdministration'>,
  transaction: Transaction,
) => {
  const survey = await ensureSurveyExists(surveyId, surveyRepo, transaction)
  ensureSurveyCanBeAdministered(survey)
  const administration = await ensureAdministrationExists(surveyId, administrationId, administrationRepo, transaction)
  const participants = await validateAdministration(input, participantRepo, transaction)

  const isAnonymous = input.is_anonymous ?? 0
  if (Number(administration.is_anonymous) !== Number(isAnonymous)) {
    const responseCount = await responseRepo.countByAdministration(administrationId, transaction)
    if (responseCount > 0) {
      throw new HttpError({
        statusCode: StatusCodes.CONFLICT,
        message: { tag: 'Anonymity cannot be changed after employees have responded' },
        description: `Administration ${administrationId} has ${responseCount} response(s)`,
      })
    }
  }

  await administrationRepo.edit(
    administrationId,
    { ...input, is_anonymous: isAnonymous },
    getAdministrationStatus(input),
    transaction,
  )
  await participantRepo.replace(administrationId, participants, input.updated_by, transaction)
  return { success: true }
}

export const surveyAdministrationDeleteUseCase = async (
  surveyId: number,
  administrationId: number,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingle' | 'delete'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'deleteByAdministrations'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countByAdministration'>,
  transaction: Transaction,
) => {
  await ensureAdministrationExists(surveyId, administrationId, administrationRepo, transaction)
  const responseCount = await responseRepo.countByAdministration(administrationId, transaction)
  if (responseCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey administration has employee responses and cannot be deleted' },
      description: `Administration ${administrationId} has ${responseCount} response(s)`,
    })
  }
  await participantRepo.deleteByAdministrations([administrationId], transaction)
  await administrationRepo.delete(administrationId, transaction)
  return { success: true }
}

export const getSurveyAdministrationResponsesUseCase = async (
  surveyId: number,
  administrationId: number,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingle'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'listByAdministration'>,
  transaction: Transaction,
) => {
  const administration = await ensureAdministrationExists(surveyId, administrationId, administrationRepo, transaction)
  const isAnonymous = Number(administration.is_anonymous) === 1
  const responses = await responseRepo.listByAdministration(administrationId, !isAnonymous, transaction)

  const rows = responses.map((r, index) => ({
    respondent_no: index + 1,
    employee:
      isAnonymous || !r.employee
        ? null
        : { id: r.employee.id, code: r.employee.code, employee_name: r.employee.employee_name },
    status: r.status,
    submitted_at: r.submitted_at,
    answers: (r.survey_response_answers ?? []).map((a) => ({
      question_id: a.question_id,
      answer: surveyAnswerValue(a),
    })),
  }))
  return {
    survey_id: surveyId,
    administration_id: administrationId,
    is_anonymous: administration.is_anonymous,
    total_responses: rows.length,
    submitted_responses: rows.filter((r) => r.status === 'completed').length,
    rows,
  }
}
