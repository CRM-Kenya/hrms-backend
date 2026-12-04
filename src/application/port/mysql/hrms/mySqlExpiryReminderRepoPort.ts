import { HrExpiryReminder } from '@/infrastructure/orm/sqlize/models/HrExpiryReminder'

export type TReminderNotification = {
  notify_type: 'admin' | 'reporting_line' | 'employee'
  reporting_line: 'first' | 'second' | 'third' | null
  days_before: number
  time_of_day: string
  format: 'one_per_contract' | 'summary'
}

export type mySqlExpiryReminderRepoPort<T> = {
  list: (
    query: { search?: string; page: number; pageSize: number },
    transaction: T,
  ) => Promise<{ rows: HrExpiryReminder[]; count: number }>
  getSingle: (id: number, transaction: T) => Promise<HrExpiryReminder | null>
  create: (
    input: { title: string; description: string | null; contract_type_id: number; is_active: number },
    notifications: TReminderNotification[],
    userId: number | undefined,
    transaction: T,
  ) => Promise<HrExpiryReminder>
  /** Replaces the notifications when they are sent */
  edit: (
    id: number,
    input: { title?: string; description?: string | null; contract_type_id?: number; is_active?: number },
    notifications: TReminderNotification[] | undefined,
    userId: number | undefined,
    transaction: T,
  ) => Promise<void>
  delete: (id: number, transaction: T) => Promise<void>
  /** id -> title of the contract types */
  contractTypeTitles: (ids: number[], transaction: T) => Promise<Map<number, string>>
}
