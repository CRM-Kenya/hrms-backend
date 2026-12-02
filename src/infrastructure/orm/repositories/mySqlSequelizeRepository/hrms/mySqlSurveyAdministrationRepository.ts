import { Op, Transaction } from 'sequelize'
import { mySqlSurveyAdministrationRepoPort } from '@/application/port/mysql/hrms/mySqlSurveyAdministrationRepoPort'
import {
  PostApiV1HrmsSurveysIdAdministrationsBody,
  PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody,
} from '@/domain/types/models/api.schemas'
import { SurveyAdministration } from '@/infrastructure/orm/sqlize/models/SurveyAdministration'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'

const administrationAttributes = [
  'id',
  'survey_id',
  'participant_type',
  'start_date',
  'end_date',
  'is_anonymous',
  'status',
  'created_at',
]

const surveyInclude = { model: Survey, as: 'survey', attributes: ['id', 'title', 'description', 'status', 'is_active'] }

export const MySqlSurveyAdministrationRepository: mySqlSurveyAdministrationRepoPort<Transaction> = {
  create: async (
    surveyId: number,
    input: PostApiV1HrmsSurveysIdAdministrationsBody,
    status: SurveyAdministration['status'],
    transaction: Transaction,
  ) => {
    // fields listed explicitly: the validated body also carries the route params (id = survey id)
    return SurveyAdministration.create(
      {
        survey_id: surveyId,
        participant_type: input.participant_type,
        start_date: input.start_date,
        end_date: input.end_date,
        is_anonymous: input.is_anonymous,
        status,
        created_by: input.created_by,
      },
      { transaction },
    )
  },

  edit: async (
    id: number,
    input: PutApiV1HrmsSurveysIdAdministrationsAdministrationIdBody,
    status: SurveyAdministration['status'],
    transaction: Transaction,
  ) => {
    await SurveyAdministration.update(
      {
        participant_type: input.participant_type,
        start_date: input.start_date,
        end_date: input.end_date,
        is_anonymous: input.is_anonymous,
        status,
        updated_by: input.updated_by,
      },
      { where: { id }, transaction },
    )
  },

  getSingle: async (id: number, transaction: Transaction) => {
    return SurveyAdministration.findByPk(id, { attributes: administrationAttributes, transaction })
  },

  getSingleWithSurvey: async (id: number, transaction: Transaction) => {
    return SurveyAdministration.findByPk(id, {
      attributes: administrationAttributes,
      include: [surveyInclude],
      transaction,
    })
  },

  listBySurvey: async (surveyId: number, transaction: Transaction) => {
    return SurveyAdministration.findAll({
      where: { survey_id: surveyId },
      attributes: administrationAttributes,
      order: [
        ['start_date', 'DESC'],
        ['id', 'DESC'],
      ],
      transaction,
    })
  },

  listForEmployee: async (
    administrationIds: number[],
    search: string,
    page: number,
    pageSize: number,
    transaction: Transaction,
  ) => {
    return SurveyAdministration.findAndCountAll({
      where: {
        [Op.or]: [{ participant_type: 'everyone' }, { id: { [Op.in]: administrationIds } }],
      },
      attributes: administrationAttributes,
      include: [
        {
          ...surveyInclude,
          required: true,
          where: {
            is_active: 1,
            status: { [Op.in]: ['active', 'closed'] },
            ...(search ? { title: { [Op.like]: `%${search}%` } } : {}),
          },
        },
      ],
      order: [
        ['start_date', 'DESC'],
        ['id', 'DESC'],
      ],
      offset: (page - 1) * pageSize,
      limit: pageSize,
      transaction,
    })
  },

  delete: async (id: number, transaction: Transaction) => {
    return SurveyAdministration.destroy({ where: { id }, transaction })
  },

  deleteBySurvey: async (surveyId: number, transaction: Transaction) => {
    return SurveyAdministration.destroy({ where: { survey_id: surveyId }, transaction })
  },
}
