import { Op, Transaction } from 'sequelize'
import {
  PostApiV1NotificationsBody,
  PutApiV1MasterNotificationsIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlNotificationsRepoPort } from '@/application/port/mysql/mySqlNotificationsRepoPort'
import { Notifications } from '@/infrastructure/orm/sqlize/models/Notifications'
import { NotificationEmpStatus } from '../../sqlize/models/NotificationEmpStatus'
import { sequelize } from '../../sqlize'
import { SalesLead } from '../../sqlize/models/SalesLead'
import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'

export const MySqlNotificationsRepository: mySqlNotificationsRepoPort<Transaction> =
  {
    create: async (
      input: PostApiV1NotificationsBody,
      transaction: Transaction,
    ) => {
      const createdNotification = await Notifications.create(
        {
          ...input,
        },
        { transaction },
      )
      return createdNotification.id
    },

    edit: async (
      id: number,
      input: PutApiV1MasterNotificationsIdBody,
      transaction: Transaction,
    ) => {
      const notification = await Notifications.findOne({ where: { id } })
      if (notification)
        await Notifications.update({ ...input }, { where: { id }, transaction })
      else await Notifications.create({ ...input }, { transaction })
    },

    list: async (options: {}) => {
      const notification = await NotificationEmpStatus.findAndCountAll({
        ...options,
        attributes: [
          [
            sequelize.fn('DISTINCT', sequelize.col('notification_id')),
            'notification_id',
          ],
        ],
        group: ['notification_id'],
      })

      return {
        rows: notification.rows,
        count: notification.count.length || 0,
      }
    },

    createNotificationEmpStatus: async (
      emp_ids: number[],
      notificaitionID: number,
      statusID: number,
      transaction: Transaction,
    ) => {
      for (const id of emp_ids) {
        await NotificationEmpStatus.create(
          {
            emp_id: id,
            notification_id: notificaitionID,
            status_id: statusID,
          },
          { transaction },
        )
      }
    },
    updateStatus: async (
      notificationIds: number[],
      statusId: number,
      all: string,
      transaction: Transaction,
    ) => {
      const whereClause: any =
        all === 'true'
          ? {} // ✅ update all
          : { notification_id: { [Op.in]: notificationIds } } // ✅ update only given IDs

      const [affectedRows] = await NotificationEmpStatus.update(
        { status_id: statusId },
        { where: whereClause, transaction },
      )

      return affectedRows
    },

    getSalesLead: async (id: number, transaction: Transaction) => {
      return await SalesLead.findOne({
        where: { id: id },
        attributes: ['code', 'customer_id', 'contact_id', 'lead_owner', 'id'],
        transaction,
      })
    },

    getTodoList: async (
      emp_id: number,
      include: TModuleIncluded<TModelsArray>,
      transaction: Transaction,
    ): Promise<{ rows: NotificationEmpStatus[]; count: number }> => {
      const allowedHeaderPatterns = [
        '%Job Estimation Created%',
        '%Job Estimation Created%',
        '%PayRoll Run%',
        '%GeneralQuery Created%',
        '%Project Status Updated%',
        '%Project Created%',
        '%Timesheet submitted%',
        '%WardrobeLoan Request Approved%',
        '%Wardrobe Loan Created%',
        '%FinalSettlement%',
        '%LeaveRequest%',
        '%TravelRequest%',
        '%LeavePlan%'
      ]

      const { rows, count } = await NotificationEmpStatus.findAndCountAll({
        attributes: ['notification_id'],
        where: { emp_id },
        group: ['notification_id'],
        order: [['id', 'DESC']],
        include: include.map((inc) => {
          if (inc.as === 'notification') {
            return {
              ...inc,
              where: {
                header_message: {
                  [Op.or]: allowedHeaderPatterns.map((p) => ({ [Op.like]: p })),
                },
              },
              required: true,
            }
          }
          return inc
        }),
        transaction,
      })

      return {
        rows,
        count: Array.isArray(count) ? count.length : count,
      }
    },

    deleteOlderThan: async (date: Date, transaction: Transaction) => {
      return Notifications.destroy({
        where: {
          created_at: {
            [Op.lt]: date,
          },
        },
        transaction,
      })
    },
  }
