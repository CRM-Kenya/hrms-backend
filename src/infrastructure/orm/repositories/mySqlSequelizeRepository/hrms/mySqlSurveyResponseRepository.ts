import { Op, Transaction, col, fn, literal } from 'sequelize'
import { mySqlSurveyResponseRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyResponseRepoPort'
import { PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem } from '@/domain/types/models/api.schemas'
import { SurveyResponse } from '@/infrastructure/orm/sqlize/models/SurveyResponse'
import { SurveyResponseAnswer } from '@/infrastructure/orm/sqlize/models/SurveyResponseAnswer'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

const answersInclude = {
  model: SurveyResponseAnswer,
  as: 'survey_response_answers',
  attributes: ['id', 'question_id', 'answer_text', 'answer_option'],
}

export const MySqlSurveyResponseRepository: mySqlSurveyResponseRepoPort<Transaction> = {
  findForEmployee: async (administrationId: number, employeeId: number, transaction: Transaction) => {
    return SurveyResponse.findOne({
      where: { administration_id: administrationId, employee_id: employeeId },
      attributes: ['id', 'administration_id', 'survey_id', 'employee_id', 'status', 'submitted_at'],
      include: [answersInclude],
      transaction,
    })
  },

  statusByAdministrationsForEmployee: async (
    employeeId: number,
    administrationIds: number[],
    transaction: Transaction,
  ) => {
    if (!administrationIds.length) return []
    return SurveyResponse.findAll({
      where: { employee_id: employeeId, administration_id: { [Op.in]: administrationIds } },
      attributes: ['administration_id', 'status'],
      raw: true,
      transaction,
    })
  },

  countsByAdministrations: async (administrationIds: number[], transaction: Transaction) => {
    if (!administrationIds.length) return []
    const rows = (await SurveyResponse.findAll({
      where: { administration_id: { [Op.in]: administrationIds } },
      attributes: [
        'administration_id',
        [fn('COUNT', col('id')), 'total'],
        [fn('SUM', literal("CASE WHEN status = 'completed' THEN 1 ELSE 0 END")), 'completed'],
      ],
      group: ['administration_id'],
      raw: true,
      transaction,
    })) as unknown as { administration_id: number; total: number | string; completed: number | string }[]
    return rows.map((r) => ({
      administration_id: r.administration_id,
      total: Number(r.total),
      completed: Number(r.completed),
    }))
  },

  listByAdministration: async (administrationId: number, withEmployee: boolean, transaction: Transaction) => {
    return SurveyResponse.findAll({
      where: { administration_id: administrationId },
      attributes: ['id', 'employee_id', 'status', 'submitted_at'],
      include: [
        answersInclude,
        ...(withEmployee ? [{ model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'] }] : []),
      ],
      order: [
        ['id', 'ASC'],
        [{ model: SurveyResponseAnswer, as: 'survey_response_answers' }, 'question_id', 'ASC'],
      ],
      transaction,
    })
  },

  create: async (administrationId: number, surveyId: number, employeeId: number, transaction: Transaction) => {
    return SurveyResponse.create(
      { administration_id: administrationId, survey_id: surveyId, employee_id: employeeId, status: 'in_progress' },
      { transaction },
    )
  },

  saveAnswers: async (responseId: number, answers: PutApiV1HrmsMySurveysIdAnswersBodyAnswersItem[], transaction: Transaction) => {
    if (!answers.length) return
    await SurveyResponseAnswer.bulkCreate(
      answers.map((a) => ({
        response_id: responseId,
        question_id: a.question_id,
        answer_text: Array.isArray(a.answer) ? null : a.answer,
        answer_option: Array.isArray(a.answer) ? a.answer : null,
      })),
      { updateOnDuplicate: ['answer_text', 'answer_option', 'updated_at'], transaction },
    )
    await SurveyResponse.update({ updated_at: new Date() }, { where: { id: responseId }, transaction })
  },

  markCompleted: async (responseId: number, submittedAt: Date, transaction: Transaction) => {
    await SurveyResponse.update(
      { status: 'completed', submitted_at: submittedAt },
      { where: { id: responseId }, transaction },
    )
  },

  countBySurvey: async (surveyId: number, transaction: Transaction) => {
    return SurveyResponse.count({ where: { survey_id: surveyId }, transaction })
  },

  countByAdministration: async (administrationId: number, transaction: Transaction) => {
    return SurveyResponse.count({ where: { administration_id: administrationId }, transaction })
  },

  countAnswersBySurveyQuestion: async (surveyId: number, questionId: number, transaction: Transaction) => {
    return SurveyResponseAnswer.count({
      where: { question_id: questionId },
      include: [{ model: SurveyResponse, as: 'response', attributes: [], where: { survey_id: surveyId } }],
      transaction,
    })
  },

  countAnswersByQuestion: async (questionId: number, transaction: Transaction) => {
    return SurveyResponseAnswer.count({ where: { question_id: questionId }, transaction })
  },
}
