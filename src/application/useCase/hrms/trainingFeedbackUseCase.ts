import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import type { PostApiV1HrmsTrainingProgramsIdFeedbackBody } from '@/domain/types/models/api.schemas'
import { mySqlSurveyRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyRepoPort'
import { mySqlSurveyAdministrationRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyAdministrationRepoPort'
import { mySqlSurveyParticipantRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyParticipantRepoPort'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { surveyAdministrationCreateUseCase } from './surveyAdministrationUseCase'
import { ensureSurveyExists, getAdministrationStatus, today } from './surveyCommon'
import { sendHrNotification } from './hrNotificationUseCase'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { TTrainingDeps } from './trainingUseCase'

/**
 * B301 Training feedback forms reuse Surveys: the form is a survey with its questions, and sending it makes a survey administration
 * for the participants who attended. They answer it in Self Service > Surveys; the results are the survey's responses.
 */
export type TFeedbackDeps = TTrainingDeps & {
  surveyRepo: Pick<mySqlSurveyRepoPort<Transaction>, 'getSingle' | 'updateStatus'>
  administrationRepo: Pick<mySqlSurveyAdministrationRepoPort<Transaction>, 'create' | 'getSingle' | 'getSingleWithSurvey'>
  participantRepo: Pick<mySqlSurveyParticipantRepoPort<Transaction>, 'replace' | 'findReferences'>
  responseRepo: Pick<mySqlSurveyResponseRepoPort<Transaction>, 'countsByAdministrations' | 'statusByAdministrationsForEmployee'>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
}

const ATTENDED = ['attended', 'completed']

const summaryOf = async (deps: TFeedbackDeps, surveyId: number, administrationId: number, invited: number, transaction: Transaction) => {
  const administration = await deps.administrationRepo.getSingleWithSurvey(administrationId, transaction)
  const [counts] = await deps.responseRepo.countsByAdministrations([administrationId], transaction)
  const started = Number(counts?.total ?? 0)
  const completed = Number(counts?.completed ?? 0)
  return {
    survey: { id: surveyId, title: administration?.survey?.title ?? '' },
    administration: administration
      ? {
          id: administration.id,
          start_date: administration.start_date,
          end_date: administration.end_date,
          status: getAdministrationStatus(administration),
          is_anonymous: Number(administration.is_anonymous) === 1,
        }
      : null,
    invited,
    started,
    completed,
    pending: Math.max(invited - completed, 0),
  }
}

/** the feedback sent for a programme (nothing when it was not sent yet) */
export const trainingFeedbackGetUseCase = async (deps: TFeedbackDeps, programId: number, transaction: Transaction) => {
  const program = await deps.trainingRepo.findProgram(programId, transaction)
  if (!program) throw notFoundError('Training programme', programId)
  if (!program.feedback_survey_id || !program.feedback_administration_id) return null
  const invited = (await deps.trainingRepo.participantsOf(programId, transaction)).filter((p) => ATTENDED.includes(p.status)).length
  return summaryOf(deps, program.feedback_survey_id, program.feedback_administration_id, invited, transaction)
}

/** Sends the feedback form (a survey) to every participant who attended a completed programme */
export const trainingFeedbackSendUseCase = async (deps: TFeedbackDeps, programId: number, input: PostApiV1HrmsTrainingProgramsIdFeedbackBody, actorId: number, transaction: Transaction) => {
  const program = await deps.trainingRepo.findProgram(programId, transaction)
  if (!program) throw notFoundError('Training programme', programId)
  if (program.status !== 'completed') throw badRequestError('The feedback form is sent once the programme is completed')
  if (program.feedback_administration_id) throw conflictError('The feedback form was already sent for this programme')
  const startDate = input.start_date ?? today()
  if (dayjs(input.end_date).isBefore(dayjs(startDate), 'day')) throw badRequestError('The end date cannot be before the start date')
  const survey = await ensureSurveyExists(input.survey_id, deps.surveyRepo, transaction)
  if (!(await deps.trainingRepo.surveyQuestionCount(survey.id, transaction))) throw badRequestError('The survey has no questions: add them in Surveys first')

  const attended = (await deps.trainingRepo.participantsOf(programId, transaction)).filter((p) => ATTENDED.includes(p.status))
  if (!attended.length) throw badRequestError('No participant attended this programme')
  const created = await surveyAdministrationCreateUseCase(
    survey.id,
    {
      participant_type: 'selected',
      participants: attended.map((p) => ({ target_type: 'employee', target_id: p.employee_id })),
      start_date: startDate,
      end_date: input.end_date,
      is_anonymous: input.is_anonymous ? 1 : 0,
      created_by: actorId,
    } as never,
    deps.surveyRepo,
    deps.administrationRepo,
    deps.participantRepo,
    transaction,
  )
  await program.update({ feedback_survey_id: survey.id, feedback_administration_id: created.id, updated_by: actorId }, { transaction })
  await sendHrNotification(
    {
      eventKey: 'training.feedback.requested',
      recipientIds: attended.map((p) => p.employee_id),
      entityId: program.id,
      code: program.code ?? String(program.id),
      modulePath: '/self-services/surveys',
      createdBy: actorId,
      replacements: { '#Title': program.title, '#Code': program.code ?? '', '#Date': dayjs(input.end_date).format('D MMM YYYY') },
    },
    deps.notificationRepo,
    transaction,
  )
  return summaryOf(deps, survey.id, created.id, attended.length, transaction)
}

/** The feedback forms waiting for (or already answered by) the signed-in employee, with the Surveys administration to open */
export const myFeedbackUseCase = async (deps: TFeedbackDeps, employeeId: number, transaction: Transaction) => {
  const participations = await deps.trainingRepo.feedbackParticipations(employeeId, transaction)
  const administrationIds = participations.map((p) => Number(p.program.feedback_administration_id))
  const statuses = administrationIds.length ? await deps.responseRepo.statusByAdministrationsForEmployee(employeeId, administrationIds, transaction) : []
  const statusOf = new Map(statuses.map((s) => [s.administration_id, s.status]))
  const rows = []
  for (const p of participations) {
    const administrationId = Number(p.program.feedback_administration_id)
    const administration = await deps.administrationRepo.getSingleWithSurvey(administrationId, transaction)
    if (!administration) continue
    const answered = statusOf.get(administrationId) === 'completed'
    const open = getAdministrationStatus(administration) === 'open'
    rows.push({
      administration_id: administrationId,
      programme: { id: p.program.id, title: p.program.title, code: p.program.code },
      survey_title: administration.survey?.title ?? '',
      start_date: administration.start_date,
      end_date: administration.end_date,
      state: answered ? 'answered' : open ? 'open' : getAdministrationStatus(administration) === 'scheduled' ? 'upcoming' : 'closed',
    })
  }
  return rows
}
