import { FindAndCountOptions, Transaction } from 'sequelize'
import { mySqlAnnouncementRepoPort } from '@/application/port/mysql/hrms/mySqlAnnouncementRepoPort'
import { Announcement } from '@/infrastructure/orm/sqlize/models/Announcement'

export const mySqlAnnouncementRepository: mySqlAnnouncementRepoPort<Transaction> = {
  create: async (input, transaction: Transaction) => {
    return Announcement.create({ ...input }, { transaction })
  },

  edit: async (id: number, input, transaction: Transaction) => {
    await Announcement.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: FindAndCountOptions) => {
    return Announcement.findAndCountAll(options)
  },

  getSingle: async (id: number, include, transaction: Transaction) => {
    return Announcement.findByPk(id, { include, transaction })
  },
}
