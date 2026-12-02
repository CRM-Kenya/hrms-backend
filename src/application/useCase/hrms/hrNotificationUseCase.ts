import { Transaction } from 'sequelize'
import { logger } from '@/infrastructure/helpers/logger'
import { FRONT_ENDPOINT } from '@/application/utils/common/moduleConst'
import { notificationCreateUseCase } from '../notificationsUseCase'
import { MySqlNotificationsRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationsRepository'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'

export type THrNotificationInput = {
  /** notification_templates.event_key */
  eventKey: string
  recipientIds: (number | null | undefined)[]
  entityId: number
  code?: string | null
  /** Name shown on the notification (customer_name column) */
  subjectName?: string | null
  /** Front-end path below FRONT_ENDPOINT */
  modulePath: string
  createdBy: number
  /** Placeholder values, e.g. { '#EmployeeName': 'Jane' } */
  replacements?: Record<string, string | number | null | undefined>
}

const fill = (text: string | null | undefined, replacements: THrNotificationInput['replacements'] = {}) =>
  Object.entries(replacements).reduce((result, [key, value]) => result.split(key).join(String(value ?? '')), text ?? '')

/**
 * In-app notification for an HRMS event. The template is found by event_key (no hard-coded template ids);
 * nothing is sent when the template is missing or there is no recipient.
 * PENDING CONFIRMATION: e-mail channel (hr_notification_settings.notify_via_email) is not sent yet.
 */
export const sendHrNotification = async (
  input: THrNotificationInput,
  hrNotificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey'>,
  transaction: Transaction,
) => {
  const recipients = [...new Set(input.recipientIds.filter((id): id is number => Boolean(id)))]
  if (!recipients.length) return { sent: false }
  const template = await hrNotificationRepo.findTemplateByEventKey(input.eventKey, transaction)
  if (!template) {
    logger.warn(`Notification template with event_key ${input.eventKey} is missing, notification skipped`)
    return { sent: false }
  }
  await notificationCreateUseCase(
    {
      template_id: template.id,
      created_by: input.createdBy,
      entity_id: input.entityId,
      code: input.code ?? '',
      customer_name: input.subjectName ?? '',
      module_url: `${FRONT_ENDPOINT}${input.modulePath}`,
      header_message: fill(template.header_message, input.replacements),
      message: fill(template.template, input.replacements),
      status: 'Pending',
      is_active: 1,
      team_member: recipients,
    },
    MySqlNotificationsRepository,
    transaction,
  )
  return { sent: true }
}
