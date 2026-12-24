import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { TModelsArray, TModuleIncludedWithNested } from '@/domain/types/globalTypes'
import { PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType } from '@/domain/types/models/api.schemas'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlSurveyRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyRepoPort'
import { mySqlSurveyParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyParticipantRepoPort'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import { SurveyAdministration } from '@/infrastructure/orm/sqlize/models/SurveyAdministration'
import type { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import { mySqlSurveyCommonDataRepository as surveyCommonData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlSurveyCommonDataRepository'
import { SurveyResponseAnswer } from '@/infrastructure/orm/sqlize/models/SurveyResponseAnswer'

export const SURVEY_STATUS = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  CLOSED: 'closed',
} as const

export const ADMINISTRATION_STATUS = {
  SCHEDULED: 'scheduled',
  OPEN: 'open',
  CLOSED: 'closed',
} as const

export const today = () => dayjs().format('YYYY-MM-DD')

export const surveyBadRequest = (tag: string) =>
  new HttpError({ statusCode: StatusCodes.BAD_REQUEST, message: { tag }, description: tag })

/**
 * Administration status from its duration: scheduled before the start date, closed after the end date.
 */
export const getAdministrationStatus = (
  administration: Pick<SurveyAdministration, 'start_date' | 'end_date'>,
  currentDate: string = today(),
) => {
  if (currentDate < administration.start_date) return ADMINISTRATION_STATUS.SCHEDULED
  if (currentDate > administration.end_date) return ADMINISTRATION_STATUS.CLOSED
  return ADMINISTRATION_STATUS.OPEN
}

/**
 * Library question of each survey question with its category and the job roles allowed to answer it.
 */
export const surveyQuestionsInclude = (): TModuleIncludedWithNested<TModelsArray> => [
  {
    model: surveyCommonData.surveyQuestion,
    as: 'question',
    attributes: ['id', 'category_id', 'title', 'answer_format', 'options'],
    include: [
      { model: surveyCommonData.mSurveyQuestionCategory, as: 'category', attributes: ['id', 'title'] },
      { model: surveyCommonData.surveyQuestionJobRole, as: 'survey_question_job_roles', attributes: ['job_role_id'] },
    ],
  },
]

/**
 * A question without job roles can be answered by everyone; otherwise only by the listed job roles.
 */
export const canJobRoleAnswer = (question: SurveyQuestion | undefined, jobRoleId: number | null) => {
  const jobRoleIds = (question?.survey_question_job_roles ?? []).map((r) => r.job_role_id)
  return !jobRoleIds.length || (jobRoleId !== null && jobRoleIds.includes(jobRoleId))
}

/**
 * dropdown answers are stored in answer_option (array of options); text answers in answer_text.
 */
export const surveyAnswerValue = (answer: Pick<SurveyResponseAnswer, 'answer_text' | 'answer_option'>) =>
  answer.answer_option ?? answer.answer_text

export const ensureSurveyExists = async (
  id: number,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const survey = await surveyRepo.getSingle(id, [], transaction)
  if (!survey) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Survey not found' },
      description: `Survey ${id} not found`,
    })
  }
  return survey
}

/**
 * Administrations with their participants (each with the name of the employee / department / office /
 * designation / job role / employee group it refers to), current status and response counts.
 */
export const listAdministrationsWithDetails = async (
  administrations: SurveyAdministration[],
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'listByAdministrations' | 'findReferences'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countsByAdministrations'>,
  transaction: Transaction,
) => {
  const ids = administrations.map((a) => a.id)
  const participants = await participantRepo.listByAdministrations(ids, transaction)

  const idsByType = new Map<string, number[]>()
  for (const p of participants) {
    if (p.target_id) idsByType.set(p.target_type, [...(idsByType.get(p.target_type) ?? []), p.target_id])
  }
  const names = new Map<string, string>()
  for (const [targetType, targetIds] of idsByType) {
    const references = await participantRepo.findReferences(
      targetType as PostApiV1HrmsSurveysIdAdministrationsBodyParticipantsItemTargetType,
      [...new Set(targetIds)],
      transaction,
    )
    for (const ref of references) names.set(`${targetType}:${ref.id}`, ref.name)
  }

  const counts = new Map(
    (await responseRepo.countsByAdministrations(ids, transaction)).map((c) => [c.administration_id, c]),
  )

  return administrations.map((a) => ({
    ...a.toJSON(),
    status: getAdministrationStatus(a),
    participants: participants
      .filter((p) => p.owner_id === a.id)
      .map((p) => ({
        id: p.id,
        target_type: p.target_type,
        target_id: p.target_id,
        target_name: names.get(`${p.target_type}:${p.target_id}`) ?? null,
      })),
    total_responses: counts.get(a.id)?.total ?? 0,
    completed_responses: counts.get(a.id)?.completed ?? 0,
  }))
}
