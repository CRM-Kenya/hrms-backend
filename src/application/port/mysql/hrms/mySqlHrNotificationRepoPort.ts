import { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'

export type TNotificationSettingWithRecipients = HrNotificationSetting & { recipients: HrAudienceTarget[] }

export type mySqlHrNotificationRepoPort<T> = {
  findTemplateByEventKey: (eventKey: string, transaction: T) => Promise<NotificationTemplates | null>
  /** Enabled notification settings of the event (per policy when policyIds is given) with their recipients */
  findSettings: (eventKey: string, policyIds: number[] | null, transaction: T) => Promise<TNotificationSettingWithRecipients[]>
  /** Name and e-mail address (business e-mail, else personal) of the given active employees */
  findEmployeeEmails: (ids: number[], transaction: T) => Promise<{ id: number; name: string; email: string }[]>
  /** Active employees of the given departments / designations / job roles */
  findEmployeesByTargets: (
    targets: { target_type: 'department' | 'designation' | 'job_role'; target_id: number }[],
    transaction: T,
  ) => Promise<number[]>
}
