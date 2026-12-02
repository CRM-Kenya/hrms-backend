import { Transaction } from 'sequelize'
import {
  PostApiV1NotificationTemplateBody,
  PutApiV1NotificationTemplateIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlNotificationTemplatesRepoPort } from '@/application/port/mysql/mySqlNotificationTemplatesRepoPort'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'

export const MySqlNotificationTemplatesRepository: mySqlNotificationTemplatesRepoPort<Transaction> =
  {
    create: async (
      input: PostApiV1NotificationTemplateBody,
      transaction: Transaction,
    ) => {
      await NotificationTemplates.create(
        {
          ...input,
        },
        { transaction },
      )
    },

    edit: async (
      id: number,
      input: PutApiV1NotificationTemplateIdBody,
      transaction: Transaction,
    ) => {
      const notification = await NotificationTemplates.findOne({
        where: { id },
      })
      if (notification)
        await NotificationTemplates.update(
          { ...input },
          { where: { id }, transaction },
        )
      else await NotificationTemplates.create({ ...input }, { transaction })
    },

    list: async (options: {}) => {
      const notification = await NotificationTemplates.findAndCountAll(options)
      return notification
    },

    getSingle: async (id: number, include, transaction: Transaction) => {
      const data = await NotificationTemplates.findByPk(id, {
        include,
        transaction,
      })
      return data!
    },
    getTemplate: async (
      moduleId: number,
      activity:string,
      transaction: Transaction,
      status: string | null,
    ) => {
      const template = await NotificationTemplates.findOne({
        where: { module_id: moduleId, activity },
        transaction,
      })
      return template!
    },
  }
