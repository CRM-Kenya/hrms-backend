import { HrExpiryReminder } from '@/infrastructure/orm/sqlize/models/HrExpiryReminder'

export type TExpiringEmployee = {
  id: number
  code: string
  name: string
  email: string | null
  contract_type: string | null
  contract_end_date: string
  supervisor_id: number | null
}

export type TPerson = { id: number; name: string; email: string | null; supervisor_id: number | null }

export type mySqlExpiryReminderMailRepoPort<T> = {
  /** Active reminders with their notifications and the title / end-date flag of the contract type */
  listActiveReminders: (
    transaction: T,
  ) => Promise<{ reminder: HrExpiryReminder; typeTitle: string; typeHasEndDate: boolean }[]>
  /** Active employees whose contract ends on the date and is of the type (title, or any ending type for temporary staff) */
  findExpiring: (endDate: string, typeTitle: string, transaction: T) => Promise<TExpiringEmployee[]>
  getPeople: (ids: number[], transaction: T) => Promise<TPerson[]>
  listHrAdmins: (transaction: T) => Promise<TPerson[]>
  alreadySent: (notificationId: number, dedupeKeys: string[], transaction: T) => Promise<Set<string>>
  logSend: (
    row: { notification_id: number; dedupe_key: string; recipient_email: string; subject: string; status: 'sent' | 'failed'; error?: string | null },
    transaction: T,
  ) => Promise<void>
}
