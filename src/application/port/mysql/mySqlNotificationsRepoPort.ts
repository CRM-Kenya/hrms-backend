import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1NotificationsBody,
  PutApiV1MasterNotificationsIdBody,
} from '@/domain/types/models/api.schemas'
import { NotificationEmpStatus } from '@/infrastructure/orm/sqlize/models/NotificationEmpStatus'
import { Notifications } from '@/infrastructure/orm/sqlize/models/Notifications'

export type mySqlNotificationsRepoPort<T> = {
  create: (input: PostApiV1NotificationsBody, transaction: T) => Promise<number>
  list: (options: {}) => Promise<{
    rows: NotificationEmpStatus[]
    count: number
  }>
  edit: (
    id: number,
    input: PutApiV1MasterNotificationsIdBody,
    transaction: T,
  ) => Promise<void>
  createNotificationEmpStatus: (
    emp_id: any,
    notificaitionID: number,
    statusID: number,
    transaction: T,
  ) => Promise<void>
  updateStatus: (
    notificationIds: number[],
    statusId: number,
    all: string,
    transaction: T,
  ) => Promise<number>
  getSalesLead: (id: number, transaction: T) => Promise<any>
  getTodoList: (
    emp_id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
    options?: {
      limit?: number
      offset?: number
      order?: any
    },
  ) => Promise<{
    rows: NotificationEmpStatus[]
    count: number
  }>

  deleteOlderThan: (date: Date, transaction: T) => Promise<number>
}
