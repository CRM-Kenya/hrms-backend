import type { HrReportSchedule } from '@/infrastructure/orm/sqlize/models/HrReportSchedule'

/** B310: reading the schedules that may be due, and writing down what a run did */
export type TMySqlReportScheduleRunRepoPort<T> = {
  findActiveSchedules: (transaction: T) => Promise<HrReportSchedule[]>
  findScheduleById: (id: number, transaction: T) => Promise<HrReportSchedule | null>
  markRun: (id: number, run: { day: string; status: 'sent' | 'failed'; message: string }, transaction: T) => Promise<void>
  addAudit: (entry: { action: string; id: number; name: string; detail: string | null; actorId: number }, transaction: T) => Promise<void>
}
