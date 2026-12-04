import { Op, Transaction } from 'sequelize'
import {
  mySqlExpiryReminderRepoPort,
  TReminderNotification,
} from '@/application/port/mysql/hrms/mySqlExpiryReminderRepoPort'
import { HrExpiryReminder } from '@/infrastructure/orm/sqlize/models/HrExpiryReminder'
import { HrExpiryReminderNotification } from '@/infrastructure/orm/sqlize/models/HrExpiryReminderNotification'
import { HrContractType } from '@/infrastructure/orm/sqlize/models/HrContractType'

const notificationRows = (reminderId: number, notifications: TReminderNotification[], userId: number | undefined) =>
  notifications.map((n) => ({ ...n, reminder_id: reminderId, created_by: userId }))

export const MySqlExpiryReminderRepository: mySqlExpiryReminderRepoPort<Transaction> = {
  list: async ({ search, page, pageSize }, transaction) => {
    const { rows, count } = await HrExpiryReminder.findAndCountAll({
      where: search ? { title: { [Op.like]: `%${search}%` } } : {},
      include: [{ model: HrExpiryReminderNotification, as: 'notifications' }],
      order: [['id', 'DESC']],
      limit: pageSize,
      offset: (page - 1) * pageSize,
      distinct: true,
      transaction,
    })
    return { rows, count }
  },

  getSingle: async (id, transaction) =>
    HrExpiryReminder.findByPk(id, { include: [{ model: HrExpiryReminderNotification, as: 'notifications' }], transaction }),

  create: async (input, notifications, userId, transaction) => {
    const reminder = await HrExpiryReminder.create({ ...input, created_by: userId }, { transaction })
    await HrExpiryReminderNotification.bulkCreate(notificationRows(reminder.id, notifications, userId), { transaction })
    return reminder
  },

  edit: async (id, input, notifications, userId, transaction) => {
    await HrExpiryReminder.update({ ...input, updated_by: userId }, { where: { id }, transaction })
    if (notifications) {
      await HrExpiryReminderNotification.destroy({ where: { reminder_id: id }, transaction })
      await HrExpiryReminderNotification.bulkCreate(notificationRows(id, notifications, userId), { transaction })
    }
  },

  delete: async (id, transaction) => {
    await HrExpiryReminderNotification.destroy({ where: { reminder_id: id }, transaction })
    await HrExpiryReminder.destroy({ where: { id }, transaction })
  },

  contractTypeTitles: async (ids, transaction) => {
    const rows = ids.length ? await HrContractType.findAll({ where: { id: ids }, attributes: ['id', 'title'], transaction }) : []
    return new Map(rows.map((r) => [Number(r.id), r.title]))
  },
}
