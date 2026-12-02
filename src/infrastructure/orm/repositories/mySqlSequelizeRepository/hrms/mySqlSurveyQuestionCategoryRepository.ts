import { col, FindAndCountOptions, fn, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlSurveyQuestionCategoryRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyQuestionCategoryRepoPort'
import {
  PostApiV1HrmsSurveyCategoriesBody,
  PutApiV1HrmsSurveyCategoriesIdBody,
} from '@/domain/types/models/api.schemas'
import { MSurveyQuestionCategory } from '@/infrastructure/orm/sqlize/models/MSurveyQuestionCategory'
import { SurveyQuestion } from '@/infrastructure/orm/sqlize/models/SurveyQuestion'

export const MySqlSurveyQuestionCategoryRepository: mySqlSurveyQuestionCategoryRepoPort<Transaction> = {
  create: async (input: PostApiV1HrmsSurveyCategoriesBody, transaction: Transaction) => {
    return MSurveyQuestionCategory.create({ ...input }, { transaction })
  },

  edit: async (id: number, input: PutApiV1HrmsSurveyCategoriesIdBody, transaction: Transaction) => {
    await MSurveyQuestionCategory.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: FindAndCountOptions) => {
    return MSurveyQuestionCategory.findAndCountAll(options)
  },

  getSingle: async (id: number, include, transaction: Transaction) => {
    return MSurveyQuestionCategory.findByPk(id, { include, transaction })
  },

  findByTitle: async (title: string, transaction: Transaction, excludeId?: number) => {
    const where: WhereOptions<MSurveyQuestionCategory> = excludeId
      ? { title, id: { [Op.ne]: excludeId } }
      : { title }
    return MSurveyQuestionCategory.findOne({ where, transaction })
  },

  questionCounts: async (categoryIds: number[], transaction: Transaction) => {
    if (!categoryIds.length) return new Map()
    const rows = (await SurveyQuestion.findAll({
      where: { category_id: { [Op.in]: categoryIds } },
      attributes: ['category_id', [fn('COUNT', col('id')), 'total']],
      group: ['category_id'],
      raw: true,
      transaction,
    })) as unknown as { category_id: number; total: number | string }[]
    return new Map(rows.map((r) => [r.category_id, Number(r.total)]))
  },

  listActive: async (transaction: Transaction) => {
    return MSurveyQuestionCategory.findAll({
      where: { is_active: 1 },
      attributes: ['id', 'title', 'description'],
      order: [['title', 'ASC']],
      transaction,
    })
  },

  delete: async (id: number, transaction: Transaction) => {
    return MSurveyQuestionCategory.destroy({ where: { id }, transaction })
  },
}
