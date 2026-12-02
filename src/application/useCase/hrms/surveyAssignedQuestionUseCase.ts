import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsSurveysIdQuestionsBody,
  PostApiV1HrmsSurveysIdQuestionsCopyBody,
  PutApiV1HrmsSurveysIdQuestionsOrderBody,
  PutApiV1HrmsSurveysIdQuestionsQuestionIdBody,
} from '@/domain/types/models/api.schemas'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlSurveyRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyRepoPort'
import { mySqlSurveyQuestionRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionRepoPort'
import { mySqlSurveyQuestionAssignmentRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionAssignmentRepoPort'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import {
  ensureSurveyExists,
  surveyBadRequest,
  surveyQuestionsInclude,
} from '@/application/useCase/hrms/surveyCommon'

const questionNotInSurvey = (surveyId: number, questionId: number) =>
  new HttpError({
    statusCode: StatusCodes.NOT_FOUND,
    message: { tag: 'Question is not part of this survey' },
    description: `Question ${questionId} is not part of survey ${surveyId}`,
  })

/**
 * Appends questions that are not yet in the survey after the last question,
 * keeping the given order. Returns how many questions were added.
 */
const appendQuestions = async (
  surveyId: number,
  questions: { question_id: number; is_compulsory: number }[],
  createdBy: number | undefined,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey' | 'addQuestions'>,
  transaction: Transaction,
) => {
  const current = await assignmentRepo.listBySurvey(surveyId, [], transaction)
  const existingIds = new Set(current.map((q) => q.question_id))
  const newQuestions = questions.filter((q) => !existingIds.has(q.question_id))
  if (newQuestions.length) {
    const lastOrder = current.reduce((max, q) => Math.max(max, q.sort_order), 0)
    await assignmentRepo.addQuestions(surveyId, newQuestions, lastOrder + 1, createdBy, transaction)
  }
  return { success: true, added: newQuestions.length, skipped: questions.length - newQuestions.length }
}

export const surveyAssignedQuestionListUseCase = async (
  surveyId: number,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey'>,
  transaction: Transaction,
) => {
  await ensureSurveyExists(surveyId, surveyRepo, transaction)
  return assignmentRepo.listBySurvey(surveyId, surveyQuestionsInclude(), transaction)
}

export const surveyAssignedQuestionAddUseCase = async (
  surveyId: number,
  input: PostApiV1HrmsSurveysIdQuestionsBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  questionRepo: Pick<mySqlSurveyQuestionRepoPort<Transaction>, 'findActiveByIds'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey' | 'addQuestions'>,
  transaction: Transaction,
) => {
  await ensureSurveyExists(surveyId, surveyRepo, transaction)
  const questionIds = [...new Set(input.question_ids)]
  const active = new Map((await questionRepo.findActiveByIds(questionIds, transaction)).map((q) => [q.id, q]))
  const invalid = questionIds.filter((id) => !active.has(id))
  if (invalid.length) {
    throw surveyBadRequest(`Survey question(s) not found or inactive: ${invalid.join(', ')}`)
  }
  const questions = questionIds.map((id) => ({ question_id: id, is_compulsory: active.get(id)!.is_compulsory }))
  return appendQuestions(surveyId, questions, input.created_by, assignmentRepo, transaction)
}

export const surveyAssignedQuestionCopyUseCase = async (
  surveyId: number,
  input: PostApiV1HrmsSurveysIdQuestionsCopyBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle' | 'setCopiedFrom'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey' | 'addQuestions'>,
  transaction: Transaction,
) => {
  if (input.source_survey_id === surveyId) {
    throw surveyBadRequest('Source survey must be different from the target survey')
  }
  await ensureSurveyExists(surveyId, surveyRepo, transaction)
  await ensureSurveyExists(input.source_survey_id, surveyRepo, transaction)

  const sourceQuestions = await assignmentRepo.listBySurvey(input.source_survey_id, [], transaction)
  let questions = sourceQuestions.map((q) => ({ question_id: q.question_id, is_compulsory: q.is_compulsory }))
  if (input.question_ids?.length) {
    const sourceIds = new Set(questions.map((q) => q.question_id))
    const notInSource = input.question_ids.filter((id) => !sourceIds.has(id))
    if (notInSource.length) {
      throw surveyBadRequest(`Question(s) not in source survey: ${notInSource.join(', ')}`)
    }
    const selected = new Set(input.question_ids)
    questions = questions.filter((q) => selected.has(q.question_id))
  }
  if (!questions.length) {
    throw surveyBadRequest('Source survey has no questions to copy')
  }
  const result = await appendQuestions(surveyId, questions, input.created_by, assignmentRepo, transaction)
  await surveyRepo.setCopiedFrom(surveyId, input.source_survey_id, input.created_by, transaction)
  return result
}

export const surveyAssignedQuestionOrderUseCase = async (
  surveyId: number,
  input: PutApiV1HrmsSurveysIdQuestionsOrderBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey' | 'updateOrder'>,
  transaction: Transaction,
) => {
  await ensureSurveyExists(surveyId, surveyRepo, transaction)
  const current = await assignmentRepo.listBySurvey(surveyId, [], transaction)
  const currentIds = new Set(current.map((q) => q.question_id))
  const orderedIds = input.question_ids
  const isSameSet =
    orderedIds.length === currentIds.size &&
    new Set(orderedIds).size === orderedIds.length &&
    orderedIds.every((id) => currentIds.has(id))
  if (!isSameSet) {
    throw surveyBadRequest('question_ids must contain every question of the survey exactly once')
  }
  await assignmentRepo.updateOrder(surveyId, orderedIds, transaction)
  return { success: true }
}

export const surveyAssignedQuestionCompulsoryUseCase = async (
  surveyId: number,
  questionId: number,
  input: PutApiV1HrmsSurveysIdQuestionsQuestionIdBody,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'listBySurvey' | 'setCompulsory'>,
  transaction: Transaction,
) => {
  await ensureSurveyExists(surveyId, surveyRepo, transaction)
  const current = await assignmentRepo.listBySurvey(surveyId, [], transaction)
  if (!current.some((q) => q.question_id === questionId)) {
    throw questionNotInSurvey(surveyId, questionId)
  }
  await assignmentRepo.setCompulsory(surveyId, questionId, input.is_compulsory, transaction)
  return { success: true }
}

export const surveyAssignedQuestionRemoveUseCase = async (
  surveyId: number,
  questionId: number,
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle'>,
  assignmentRepo: Pick<mySqlSurveyQuestionAssignmentRepoPort<Transaction>, 'remove' | 'listBySurvey' | 'updateOrder'>,
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countAnswersBySurveyQuestion'>,
  transaction: Transaction,
) => {
  await ensureSurveyExists(surveyId, surveyRepo, transaction)
  const answerCount = await responseRepo.countAnswersBySurveyQuestion(surveyId, questionId, transaction)
  if (answerCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'Question has employee answers and cannot be removed from the survey' },
      description: `Question ${questionId} of survey ${surveyId} has ${answerCount} answer(s)`,
    })
  }
  const removed = await assignmentRepo.remove(surveyId, questionId, transaction)
  if (!removed) {
    throw questionNotInSurvey(surveyId, questionId)
  }
  const remaining = await assignmentRepo.listBySurvey(surveyId, [], transaction)
  await assignmentRepo.updateOrder(
    surveyId,
    remaining.map((q) => q.question_id),
    transaction,
  )
  return { success: true }
}
