import { col, FindAndCountOptions, fn, Op, Transaction } from 'sequelize'
import { mySqlSurveyRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyRepoPort'
import {
  PostApiV1HrmsSurveysBody,
  PutApiV1HrmsSurveysIdBody,
  PutApiV1HrmsSurveysIdBodyStatus,
} from '@/domain/types/models/api.schemas'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { SurveyQuestionAssignment } from '@/infrastructure/orm/sqlize/models/SurveyQuestionAssignment'
import { SurveyAdministration } from '@/infrastructure/orm/sqlize/models/SurveyAdministration'
import { SurveyResponse } from '@/infrastructure/orm/sqlize/models/SurveyResponse'

/** COUNT(*) per survey_id of a table that has a survey_id column */
const countPerSurvey = async (
  model: typeof SurveyQuestionAssignment | typeof SurveyAdministration | typeof SurveyResponse,
  surveyIds: number[],
  transaction: Transaction,
  where: object = {},
) => {
  const rows = (await (model as typeof SurveyResponse).findAll({
    where: { survey_id: { [Op.in]: surveyIds }, ...where },
    attributes: ['survey_id', [fn('COUNT', col('id')), 'total']],
    group: ['survey_id'],
    raw: true,
    transaction,
  })) as unknown as { survey_id: number; total: number | string }[]
  return new Map(rows.map((r) => [r.survey_id, Number(r.total)]))
}

export const MySqlSurveyRepository: mySqlSurveyRepoPort<Transaction> = {
  create: async (input: PostApiV1HrmsSurveysBody, transaction: Transaction) => {
    return Survey.create({ ...input }, { transaction })
  },

  edit: async (id: number, input: PutApiV1HrmsSurveysIdBody, transaction: Transaction) => {
    await Survey.update({ ...input }, { where: { id }, transaction })
  },

  updateStatus: async (
    id: number,
    status: PutApiV1HrmsSurveysIdBodyStatus,
    updatedBy: number | undefined,
    transaction: Transaction,
  ) => {
    await Survey.update({ status, updated_by: updatedBy }, { where: { id }, transaction })
  },

  setCopiedFrom: async (id: number, sourceSurveyId: number, updatedBy: number | undefined, transaction: Transaction) => {
    await Survey.update(
      { copied_from_survey_id: sourceSurveyId, updated_by: updatedBy },
      { where: { id }, transaction },
    )
  },

  list: async (options: FindAndCountOptions) => {
    return Survey.findAndCountAll(options)
  },

  getSingle: async (id: number, include, transaction: Transaction) => {
    return Survey.findByPk(id, { include, transaction })
  },

  clearCopiedFrom: async (sourceSurveyId: number, transaction: Transaction) => {
    await Survey.update(
      { copied_from_survey_id: null },
      { where: { copied_from_survey_id: sourceSurveyId }, transaction },
    )
  },

  countExitActivities: async (id: number, transaction: Transaction) => {
    return ExitActivity.count({ where: { survey_id: id }, transaction })
  },

  countsBySurveys: async (surveyIds: number[], transaction: Transaction) => {
    if (!surveyIds.length) return []
    const questions = await countPerSurvey(SurveyQuestionAssignment, surveyIds, transaction)
    const administrations = await countPerSurvey(SurveyAdministration, surveyIds, transaction)
    const responses = await countPerSurvey(SurveyResponse, surveyIds, transaction, { status: 'completed' })
    return surveyIds.map((id) => ({
      survey_id: id,
      question_count: questions.get(id) ?? 0,
      administration_count: administrations.get(id) ?? 0,
      response_count: responses.get(id) ?? 0,
    }))
  },

  delete: async (id: number, transaction: Transaction) => {
    return Survey.destroy({ where: { id }, transaction })
  },
}
