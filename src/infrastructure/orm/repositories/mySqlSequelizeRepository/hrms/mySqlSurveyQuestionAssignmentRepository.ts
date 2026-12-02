import { Includeable, Op, Transaction } from 'sequelize'
import { mySqlSurveyQuestionAssignmentRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionAssignmentRepoPort'
import { SurveyQuestionAssignment } from '@/infrastructure/orm/sqlize/models/SurveyQuestionAssignment'

const assignmentAttributes = ['id', 'survey_id', 'question_id', 'sort_order', 'is_compulsory']

export const MySqlSurveyQuestionAssignmentRepository: mySqlSurveyQuestionAssignmentRepoPort<Transaction> = {
  listBySurvey: async (surveyId: number, include, transaction: Transaction) => {
    return SurveyQuestionAssignment.findAll({
      where: { survey_id: surveyId },
      attributes: assignmentAttributes,
      include: include as Includeable[],
      order: [['sort_order', 'ASC']],
      transaction,
    })
  },

  listBySurveys: async (surveyIds: number[], include, transaction: Transaction) => {
    if (!surveyIds.length) return []
    return SurveyQuestionAssignment.findAll({
      where: { survey_id: { [Op.in]: surveyIds } },
      attributes: assignmentAttributes,
      include: include as Includeable[],
      order: [
        ['survey_id', 'ASC'],
        ['sort_order', 'ASC'],
      ],
      transaction,
    })
  },

  addQuestions: async (
    surveyId: number,
    questions: { question_id: number; is_compulsory: number }[],
    startOrder: number,
    createdBy: number | undefined,
    transaction: Transaction,
  ) => {
    await SurveyQuestionAssignment.bulkCreate(
      questions.map((q, index) => ({
        survey_id: surveyId,
        question_id: q.question_id,
        is_compulsory: q.is_compulsory,
        sort_order: startOrder + index,
        created_by: createdBy,
      })),
      { transaction },
    )
  },

  updateOrder: async (surveyId: number, questionIds: number[], transaction: Transaction) => {
    for (const [index, questionId] of questionIds.entries()) {
      await SurveyQuestionAssignment.update(
        { sort_order: index + 1 },
        { where: { survey_id: surveyId, question_id: questionId }, transaction },
      )
    }
  },

  setCompulsory: async (surveyId: number, questionId: number, isCompulsory: number, transaction: Transaction) => {
    await SurveyQuestionAssignment.update(
      { is_compulsory: isCompulsory },
      { where: { survey_id: surveyId, question_id: questionId }, transaction },
    )
  },

  remove: async (surveyId: number, questionId: number, transaction: Transaction) => {
    return SurveyQuestionAssignment.destroy({ where: { survey_id: surveyId, question_id: questionId }, transaction })
  },

  deleteBySurvey: async (surveyId: number, transaction: Transaction) => {
    return SurveyQuestionAssignment.destroy({ where: { survey_id: surveyId }, transaction })
  },

  countByQuestion: async (questionId: number, transaction: Transaction) => {
    return SurveyQuestionAssignment.count({ where: { question_id: questionId }, transaction })
  },
}
