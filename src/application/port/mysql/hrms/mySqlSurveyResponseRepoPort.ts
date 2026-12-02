import { PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem } from '@/domain/types/models/api.schemas'
import { SurveyResponse } from '@/infrastructure/orm/sqlize/models/SurveyResponse'

export type mySqlSurveyResponseRepoPort<T> = {
  findForEmployee: (administrationId: number, employeeId: number, transaction: T) => Promise<SurveyResponse | null>
  statusByAdministrationsForEmployee: (
    employeeId: number,
    administrationIds: number[],
    transaction: T,
  ) => Promise<{ administration_id: number; status: SurveyResponse['status'] }[]>
  countsByAdministrations: (
    administrationIds: number[],
    transaction: T,
  ) => Promise<{ administration_id: number; total: number; completed: number }[]>
  listByAdministration: (
    administrationId: number,
    withEmployee: boolean,
    transaction: T,
  ) => Promise<SurveyResponse[]>
  create: (administrationId: number, surveyId: number, employeeId: number, transaction: T) => Promise<SurveyResponse>
  /**
   * Upserts answers of a response: an array answer (dropdown) is stored in answer_option,
   * a text answer in answer_text.
   */
  saveAnswers: (responseId: number, answers: PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem[], transaction: T) => Promise<void>
  markCompleted: (responseId: number, submittedAt: Date, transaction: T) => Promise<void>
  countBySurvey: (surveyId: number, transaction: T) => Promise<number>
  countByAdministration: (administrationId: number, transaction: T) => Promise<number>
  countAnswersBySurveyQuestion: (surveyId: number, questionId: number, transaction: T) => Promise<number>
  countAnswersByQuestion: (questionId: number, transaction: T) => Promise<number>
}
