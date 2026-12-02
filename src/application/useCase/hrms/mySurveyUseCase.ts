import { Transaction } from 'sequelize'
import {
  PutApiV1HrmsMySurveysIdAnswersBody,
  PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem,
} from '@/domain/types/models/api.schemas'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlSurveyAdministrationRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyAdministrationRepoPort'
import { mySqlSurveyParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyParticipantRepoPort'
import { mySqlSurveyQuestionAssignmentRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionAssignmentRepoPort'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import { SurveyResponse } from '@/infrastructure/orm/sqlize/models/SurveyResponse'
import { SurveyAdministration } from '@/infrastructure/orm/sqlize/models/SurveyAdministration'
import { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import {
  canJobRoleAnswer,
  SURVEY_STATUS,
  surveyAnswerValue,
  surveyBadRequest,
  surveyQuestionsInclude,
  today,
} from '@/application/useCase/hrms/surveyCommon'

const MAX_SHORT_TEXT_LENGTH = 255
const MAX_LONG_TEXT_LENGTH = 5000

export const SURVEY_STATE = {
  UPCOMING: 'upcoming',
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  EXPIRED: 'expired',
} as const

/**
 * State of an administration for one employee, from its duration, the survey status
 * and the employee's response status.
 */
export const getSurveyState = (
  administration: Pick<SurveyAdministration, 'start_date' | 'end_date'> & { survey?: { status: string } },
  responseStatus: SurveyResponse['status'] | null,
  currentDate: string = today(),
) => {
  if (responseStatus === 'completed') return SURVEY_STATE.COMPLETED
  if (currentDate < administration.start_date) return SURVEY_STATE.UPCOMING
  if (currentDate > administration.end_date || administration.survey?.status === SURVEY_STATUS.CLOSED) {
    return SURVEY_STATE.EXPIRED
  }
  if (responseStatus === 'in_progress') return SURVEY_STATE.IN_PROGRESS
  return SURVEY_STATE.PENDING
}

/**
 * Returns the administration when its survey is active (or closed) and it is assigned to the employee
 * (everyone, or matched by employee / department / office / designation / job role / paygrade / group).
 */
const getAssignedAdministration = async (
  administrationId: number,
  employeeId: number,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingleWithSurvey'>,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'findAdministrationIdsForEmployee'>,
  transaction: Transaction,
) => {
  const administration = await administrationRepo.getSingleWithSurvey(administrationId, transaction)
  const survey = administration?.survey
  const isVisible =
    survey &&
    Number(survey.is_active) === 1 &&
    [SURVEY_STATUS.ACTIVE, SURVEY_STATUS.CLOSED].includes(survey.status as 'active' | 'closed')
  const isAssigned =
    isVisible &&
    (administration.participant_type === 'everyone' ||
      (await participantRepo.findAdministrationIdsForEmployee(employeeId, transaction)).includes(administrationId))
  if (!administration || !isAssigned) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'Survey not found' },
      description: `Survey administration ${administrationId} is not assigned to employee ${employeeId}`,
    })
  }
  return administration
}

/**
 * Survey questions the employee's job role may answer, in question order.
 */
const getEmployeeQuestions = async (
  surveyId: number,
  employeeId: number,
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'getEmployeeJobRoleId'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey'>,
  transaction: Transaction,
) => {
  const jobRoleId = await participantRepo.getEmployeeJobRoleId(employeeId, transaction)
  const questions = await assignmentRepo.listBySurvey(surveyId, surveyQuestionsInclude(), transaction)
  return questions.filter((q) => canJobRoleAnswer(q.question, jobRoleId))
}

/**
 * Validates an answer against the question's answer format and converts it to the stored columns.
 */
const normalizeAnswer = (
  question: Pick<SurveyQuestion, 'id' | 'answer_format' | 'options'>,
  item: PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem,
): PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem => {
  const fail = (reason: string) => surveyBadRequest(`Question ${question.id}: ${reason}`)
  const { answer } = item

  if (question.answer_format === 'dropdown') {
    const options = (question.options ?? []) as string[]
    const values = [...new Set((Array.isArray(answer) ? answer : [answer]).map((v) => String(v).trim()))]
    if (!values.length || values.some((v) => !options.includes(v))) {
      throw fail('answer must be one or more of the question options')
    }
    return { question_id: question.id, answer: values }
  }

  if (Array.isArray(answer)) throw fail('answer must be a single value')
  const value = String(answer).trim()
  if (!value) throw fail('answer is required')
  const maxLength = question.answer_format === 'short_text' ? MAX_SHORT_TEXT_LENGTH : MAX_LONG_TEXT_LENGTH
  if (value.length > maxLength) throw fail(`answer must be at most ${maxLength} characters`)
  return { question_id: question.id, answer: value }
}

export const mySurveyListUseCase = async (
  employeeId: number,
  page: number,
  pageSize: number,
  search: string,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'listForEmployee'>,
  participantRepo: Pick<
    mySqlSurveyParticipantRepoPort<Transaction>,
    'findAdministrationIdsForEmployee' | 'getEmployeeJobRoleId'
  >,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurveys'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'statusByAdministrationsForEmployee'>,
  transaction: Transaction,
) => {
  const assignedIds = await participantRepo.findAdministrationIdsForEmployee(employeeId, transaction)
  const { rows, count } = await administrationRepo.listForEmployee(assignedIds, search, page, pageSize, transaction)

  const jobRoleId = await participantRepo.getEmployeeJobRoleId(employeeId, transaction)
  const surveyIds = [...new Set(rows.map((a) => a.survey_id))]
  const questionCounts = new Map<number, number>()
  for (const q of await assignmentRepo.listBySurveys(surveyIds, surveyQuestionsInclude(), transaction)) {
    if (canJobRoleAnswer(q.question, jobRoleId)) {
      questionCounts.set(q.survey_id, (questionCounts.get(q.survey_id) ?? 0) + 1)
    }
  }
  const statuses = new Map(
    (
      await responseRepo.statusByAdministrationsForEmployee(
        employeeId,
        rows.map((a) => a.id),
        transaction,
      )
    ).map((s) => [s.administration_id, s.status]),
  )

  return {
    count,
    rows: rows.map((administration) => ({
      id: administration.id,
      survey_id: administration.survey_id,
      title: administration.survey?.title,
      description: administration.survey?.description,
      start_date: administration.start_date,
      end_date: administration.end_date,
      is_anonymous: administration.is_anonymous,
      question_count: questionCounts.get(administration.survey_id) ?? 0,
      state: getSurveyState(administration, statuses.get(administration.id) ?? null),
    })),
  }
}

export const getMySurveyUseCase = async (
  administrationId: number,
  employeeId: number,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingleWithSurvey'>,
  participantRepo: Pick<
    mySqlSurveyParticipantRepoPort<Transaction>,
    'findAdministrationIdsForEmployee' | 'getEmployeeJobRoleId'
  >,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'findForEmployee'>,
  transaction: Transaction,
) => {
  const administration = await getAssignedAdministration(
    administrationId,
    employeeId,
    administrationRepo,
    participantRepo,
    transaction,
  )
  const questions = await getEmployeeQuestions(
    administration.survey_id,
    employeeId,
    participantRepo,
    assignmentRepo,
    transaction,
  )
  const response = await responseRepo.findForEmployee(administrationId, employeeId, transaction)
  const answerByQuestion = new Map((response?.survey_response_answers ?? []).map((a) => [a.question_id, a]))

  return {
    id: administration.id,
    survey_id: administration.survey_id,
    title: administration.survey?.title,
    description: administration.survey?.description,
    start_date: administration.start_date,
    end_date: administration.end_date,
    is_anonymous: administration.is_anonymous,
    state: getSurveyState(administration, response?.status ?? null),
    submitted_at: response?.submitted_at ?? null,
    questions: questions.map((q, index) => {
      const stored = answerByQuestion.get(q.question_id)
      return {
        question_no: index + 1,
        sort_order: q.sort_order,
        question_id: q.question_id,
        title: q.question?.title,
        answer_format: q.question?.answer_format,
        options: q.question?.options ?? null,
        is_compulsory: q.is_compulsory,
        category: q.question?.category ? { id: q.question.category.id, title: q.question.category.title } : null,
        answer: stored ? surveyAnswerValue(stored) : null,
      }
    }),
  }
}

export const saveMySurveyAnswersUseCase = async (
  administrationId: number,
  employeeId: number,
  input: PutApiV1HrmsMySurveysIdAnswersBody,
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'getSingleWithSurvey'>,
  participantRepo: Pick<
    mySqlSurveyParticipantRepoPort<Transaction>,
    'findAdministrationIdsForEmployee' | 'getEmployeeJobRoleId'
  >,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'findForEmployee' | 'create' | 'saveAnswers' | 'markCompleted'>,
  transaction: Transaction,
) => {
  const administration = await getAssignedAdministration(
    administrationId,
    employeeId,
    administrationRepo,
    participantRepo,
    transaction,
  )
  const existing = await responseRepo.findForEmployee(administrationId, employeeId, transaction)
  const state = getSurveyState(administration, existing?.status ?? null)

  if (state === SURVEY_STATE.COMPLETED) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Survey is already submitted' },
      description: `Employee ${employeeId} already submitted survey administration ${administrationId}`,
    })
  }
  if (state === SURVEY_STATE.UPCOMING) throw surveyBadRequest('Survey has not started yet')
  if (state === SURVEY_STATE.EXPIRED) throw surveyBadRequest('Survey has ended')

  const questions = await getEmployeeQuestions(
    administration.survey_id,
    employeeId,
    participantRepo,
    assignmentRepo,
    transaction,
  )
  const questionById = new Map(questions.map((q) => [q.question_id, q]))

  const answers = new Map<number, PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem>()
  for (const item of input.answers) {
    const assignment = questionById.get(item.question_id)
    if (!assignment?.question) throw surveyBadRequest(`Question ${item.question_id} is not part of this survey`)
    answers.set(item.question_id, normalizeAnswer(assignment.question, item))
  }

  const isSubmit = Number(input.is_submit) === 1
  if (isSubmit) {
    const answered = new Set([
      ...(existing?.survey_response_answers ?? []).map((a) => a.question_id),
      ...answers.keys(),
    ])
    const unanswered = questions
      .map((q, index) => ({ ...q.toJSON(), question_no: index + 1 }))
      .filter((q) => Number(q.is_compulsory) === 1 && !answered.has(q.question_id))
      .map((q) => q.question_no)
    if (unanswered.length) {
      throw surveyBadRequest(
        `Please answer all compulsory questions before submitting. Unanswered question no: ${unanswered.join(', ')}`,
      )
    }
  }

  const response =
    existing ?? (await responseRepo.create(administrationId, administration.survey_id, employeeId, transaction))
  await responseRepo.saveAnswers(response.id, [...answers.values()], transaction)

  if (isSubmit) {
    await responseRepo.markCompleted(response.id, new Date(), transaction)
    return { success: true, state: SURVEY_STATE.COMPLETED }
  }
  return { success: true, state: SURVEY_STATE.IN_PROGRESS }
}
