import { FindAndCountOptions, Includeable, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlSurveyQuestionRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionRepoPort'
import {
  PostApiV1HrmsSurveyQuestionsBody,
  PutApiV1HrmsSurveyQuestionsIdBody,
} from '@/domain/types/models/api.schemas'
import { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'
import { SurveyQuestionJobRole } from '@/infrastructure/orm/sqlize/models/SurveyQuestionJobRole'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'

export const MySqlSurveyQuestionRepository: mySqlSurveyQuestionRepoPort<Transaction> = {
  create: async (input: PostApiV1HrmsSurveyQuestionsBody, transaction: Transaction) => {
    return SurveyQuestion.create({ ...input }, { transaction })
  },

  edit: async (id: number, input: PutApiV1HrmsSurveyQuestionsIdBody, transaction: Transaction) => {
    await SurveyQuestion.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: FindAndCountOptions) => {
    return SurveyQuestion.findAndCountAll(options)
  },

  getSingle: async (id: number, include, transaction: Transaction) => {
    return SurveyQuestion.findByPk(id, { include: include as Includeable[], transaction })
  },

  listActive: async (categoryId: number | undefined, include, transaction: Transaction) => {
    const where: WhereOptions<SurveyQuestion> = categoryId
      ? { is_active: 1, category_id: categoryId }
      : { is_active: 1 }
    return SurveyQuestion.findAll({
      where,
      attributes: ['id', 'category_id', 'title', 'answer_format', 'options', 'is_compulsory'],
      include: include as Includeable[],
      order: [['id', 'ASC']],
      transaction,
    })
  },

  findActiveByIds: async (ids: number[], transaction: Transaction) => {
    return SurveyQuestion.findAll({
      where: { id: { [Op.in]: ids }, is_active: 1 },
      attributes: ['id', 'is_compulsory'],
      transaction,
    })
  },

  findExistingJobRoleIds: async (jobRoleIds: number[], transaction: Transaction) => {
    if (!jobRoleIds.length) return []
    const rows = await MJobRoles.findAll({
      where: { id: { [Op.in]: jobRoleIds } },
      attributes: ['id'],
      raw: true,
      transaction,
    })
    return rows.map((r) => r.id)
  },

  replaceJobRoles: async (questionId: number, jobRoleIds: number[], transaction: Transaction) => {
    await SurveyQuestionJobRole.destroy({ where: { question_id: questionId }, transaction })
    if (!jobRoleIds.length) return
    await SurveyQuestionJobRole.bulkCreate(
      jobRoleIds.map((jobRoleId) => ({ question_id: questionId, job_role_id: jobRoleId })),
      { transaction },
    )
  },

  countByCategory: async (categoryId: number, transaction: Transaction) => {
    return SurveyQuestion.count({ where: { category_id: categoryId }, transaction })
  },

  delete: async (id: number, transaction: Transaction) => {
    await SurveyQuestionJobRole.destroy({ where: { question_id: id }, transaction })
    return SurveyQuestion.destroy({ where: { id }, transaction })
  },
}
