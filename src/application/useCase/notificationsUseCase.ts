import { literal, Op, Transaction } from 'sequelize'
import {
  SearchParams,
  TModelsArray,
  TModuleIncludedWithNested,
  TSort,
  TWhereClause,
} from '@/domain/types/globalTypes'
import { Notifications } from '@/infrastructure/orm/sqlize/models/Notifications'
import {
  PostApiV1NotificationsBody,
  PutApiV1MasterNotificationsIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlNotificationsRepoPort } from '@/application/port/mysql/mySqlNotificationsRepoPort'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MySqlRulesRepoPort } from '../port/mysql/mySqlRulesRepoPort'
import { NotificationEmpStatus } from '@/infrastructure/orm/sqlize/models/NotificationEmpStatus'
import { MNotificationStatus } from '@/infrastructure/orm/sqlize/models/MNotificationStatus'

export const notificationCreateUseCase = async (
  input: PostApiV1NotificationsBody,
  mySqlNotificationRepoPortRepo: Pick<
    mySqlNotificationsRepoPort<Transaction>,
    'create' | 'createNotificationEmpStatus'
  >,
  transaction: Transaction,
  ruleRepo?: Pick<MySqlRulesRepoPort<Transaction>, 'getRule'>,
) => {
  const rule = ruleRepo && (await ruleRepo.getRule(20, 'can_view', transaction))

  const combinedIds = [
    ...new Set(
      [
        ...(input.team_member ?? []),
        input.project_incharge,
        input.lead_owner,
        ...(input.manage_partner ?? []),
        input.reporting_manager,
        ...(input.hr_employee ?? []),
        input.project_partner,
        input.employee_timesheet_approver,
        ...((rule && rule.dataValues.departments.map((d: any) => d.department_id)) ?? []),
      ].filter((id) => id !== null && id !== undefined),
    ),
  ]

  const notificationID = await mySqlNotificationRepoPortRepo.create(
    input,
    transaction,
  )

  await mySqlNotificationRepoPortRepo.createNotificationEmpStatus(
    combinedIds,
    notificationID,
    5,
    transaction,
  )

  return { success: true }
}
