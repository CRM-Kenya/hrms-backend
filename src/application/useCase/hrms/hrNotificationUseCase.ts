import { Transaction } from 'sequelize'
import { logger } from '@/infrastructure/helpers/logger'
import { FRONT_ENDPOINT } from '@/application/utils/common/moduleConst'
import { notificationCreateUseCase } from '../notificationsUseCase'
import { MySqlNotificationsRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationsRepository'
import { renderHrEmail } from '@/application/utils/common/hrEmailTemplate'
import { sendReminderMail } from '@/application/utils/common/expiryReminderMailer'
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
  /** Policy the event belongs to: its notification settings decide whether the e-mail is sent */
  policyId?: number | null
  /** Forces the e-mail on or off; otherwise the notification settings of the event decide (on when there are none) */
  viaEmail?: boolean
  /** Button text of the e-mail, e.g. "Review request" */
  actionLabel?: string
}

const fill = (text: string | null | undefined, replacements: THrNotificationInput['replacements'] = {}) =>
  Object.entries(replacements).reduce((result, [key, value]) => result.split(key).join(String(value ?? '')), text ?? '')

/**
 * Notification for an HRMS event: an in-app notification plus a formatted e-mail (renderHrEmail). The template is
 * found by event_key (no hard-coded template ids); nothing is sent when the template is missing or there is no
 * recipient. The e-mail follows the notification settings of the event (notify_via_email); with no setting it is
 * sent. A failed e-mail is logged and never stops the in-app notification or the action that caused it. Outside
 * production sendReminderMail redirects every mail to a test address.
 */
export const sendHrNotification = async (
  input: THrNotificationInput,
  hrNotificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>,
  transaction: Transaction,
) => {
  const recipients = [...new Set(input.recipientIds.filter((id): id is number => Boolean(id)))]
  if (!recipients.length) return { sent: false }
  const template = await hrNotificationRepo.findTemplateByEventKey(input.eventKey, transaction)
  if (!template) {
    logger.warn(`Notification template with event_key ${input.eventKey} is missing, notification skipped`)
    return { sent: false }
  }
  const header = fill(template.header_message, input.replacements)
  const message = fill(template.template, input.replacements)
  const modulePath = `${FRONT_ENDPOINT}${input.modulePath}`
  await notificationCreateUseCase(
    {
      template_id: template.id,
      created_by: input.createdBy,
      entity_id: input.entityId,
      code: input.code ?? '',
      customer_name: input.subjectName ?? '',
      module_url: modulePath,
      header_message: header,
      message,
      status: 'Pending',
      is_active: 1,
      team_member: recipients,
    },
    MySqlNotificationsRepository,
    transaction,
  )
  try {
    const settings = input.viaEmail === undefined ? await hrNotificationRepo.findSettings(input.eventKey, input.policyId ? [input.policyId] : null, transaction) : []
    const email = input.viaEmail ?? (settings.length === 0 || settings.some((s) => s.notify_via_email === 1))
    if (email) {
      const people = await hrNotificationRepo.findEmployeeEmails(recipients, transaction)
      // one mail per person, so each one is greeted by name
      await Promise.all(
        people.map((person) =>
          sendReminderMail(
            [person.email],
            header || 'HRMS notification',
            renderHrEmail({ title: header || 'HRMS notification', recipientName: person.name, message, actionLabel: input.actionLabel, actionUrl: modulePath }),
          ),
        ),
      )
    }
  } catch (error) {
    logger.warn(`E-mail of notification ${input.eventKey} failed: ${error instanceof Error ? error.message : String(error)}`)
  }
  return { sent: true }
}
