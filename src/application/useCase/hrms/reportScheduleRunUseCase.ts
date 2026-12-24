import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { logger } from '@/infrastructure/helpers/logger'
import { FRONT_ENDPOINT } from '@/application/utils/common/moduleConst'
import { renderHrEmail } from '@/application/utils/common/hrEmailTemplate'
import { buildReportCsv } from '@/application/utils/common/reportCsv'
import type { TReportAttachment } from '@/application/utils/common/expiryReminderMailer'
import type { TMySqlReportScheduleRunRepoPort } from '@/application/port/mysql/hrms/mySqlReportScheduleRunRepoPort'
import type { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import type { HrReportSchedule } from '@/infrastructure/orm/sqlize/models/HrReportSchedule'
import { orgScopeStorage } from '@/infrastructure/orm/sqlize/orgScope'
import { hrAdminAccess } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { employeeOrganizationId } from './performanceOrganization'
import { conflictError, notFoundError } from './employeeCommon'
import { reportDeliveryUseCase } from './reportsAnalyticsUseCase'
import { sendHrNotification } from './hrNotificationUseCase'

export const REPORT_SCHEDULE_EVENT = 'report.schedule.delivered'
const DAY = 'YYYY-MM-DD'
const REPORTS_URL = '/hrms/reports-and-analytics'

/**
 * True when the schedule has to run at `now`: it is active, today is inside its dates, its run time has come and it did not
 * run today. Daily runs every day; weekly on the weekday of the start date; monthly on the day of the month of the start
 * date (the last day of a shorter month); a "once" schedule runs on its start date, or the first time it is looked at after that.
 */
export const isScheduleDue = (
  s: Pick<HrReportSchedule, 'status' | 'frequency' | 'start_date' | 'end_date' | 'run_time' | 'last_run_on'>,
  now: dayjs.Dayjs,
) => {
  if (s.status !== 'active') return false
  const today = now.format(DAY)
  if (today < s.start_date || (s.end_date && today > s.end_date)) return false
  if (s.last_run_on === today) return false
  if (now.format('HH:mm') < s.run_time) return false
  const start = dayjs(s.start_date)
  if (s.frequency === 'once') return !s.last_run_on
  if (s.frequency === 'weekly') return now.day() === start.day()
  if (s.frequency === 'monthly') return now.date() === Math.min(start.date(), now.daysInMonth())
  return true
}

type TDeps = {
  scheduleRepo: TMySqlReportScheduleRunRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
  sendMail: (to: string[], subject: string, html: string, attachments: TReportAttachment[]) => Promise<unknown>
}

/** What a recipient is allowed to see: an HRMS admin the organizations they manage, anyone else their own organization with personal data hidden */
const viewOf = async (employeeId: number, transaction: Transaction) => {
  const access = await hrAdminAccess(employeeId, transaction)
  if (access.hrAdmin) return { mask: false, organizationIds: [...access.organizationIds].sort((a, b) => a - b) }
  const own = await employeeOrganizationId(employeeId, transaction)
  return { mask: true, organizationIds: own ? [own] : [] }
}

const fileName = (name: string, day: string) => `${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'report'}-${day}.csv`

/** Runs one schedule now: the report is built for each recipient's own view, sent as a CSV by e-mail, and noted in the app */
const deliver = async (deps: TDeps, schedule: HrReportSchedule, now: dayjs.Dayjs, transaction: Transaction) => {
  const recipients = [...new Set([schedule.created_by, ...(schedule.share_report ? (schedule.recipients ?? []) : [])].filter((id): id is number => Boolean(id)))]
  if (!recipients.length) return { people: 0, message: 'No one to send to' }
  const day = now.format(DAY)
  const people = await deps.notificationRepo.findEmployeeEmails(recipients, transaction)
  const emailOf = new Map(people.map((p) => [p.id, p]))

  // one run per kind of view (same organizations, same masking), however many people share it
  const views = new Map<string, { mask: boolean; organizationIds: number[]; ids: number[] }>()
  for (const id of recipients) {
    const view = await viewOf(id, transaction)
    const key = `${view.mask ? 'n' : 'a'}:${view.organizationIds.join(',')}`
    views.set(key, { ...view, ids: [...(views.get(key)?.ids ?? []), id] })
  }

  let sent = 0
  let rowsOfLast = 0
  for (const view of views.values()) {
    const result = await orgScopeStorage.run({ organizationIds: view.organizationIds }, () => reportDeliveryUseCase(schedule.report_ref, view.mask, transaction))
    rowsOfLast = result.count
    const csv = Buffer.from(`\uFEFF${buildReportCsv(result.columns, result.rows as Record<string, unknown>[])}`, 'utf8').toString('base64')
    const file: TReportAttachment = { filename: fileName(result.name, day), content: csv, contentType: 'text/csv' }
    const message = `Your scheduled report "${result.name}" (${schedule.name}) is attached as a CSV file.\n${result.count} row${result.count === 1 ? '' : 's'}, run on ${now.format('DD MMM YYYY')}.${view.mask ? '\nPersonal data fields are hidden for you.' : ''}`
    for (const id of view.ids) {
      const person = emailOf.get(id)
      if (!person?.email) continue
      await deps.sendMail([person.email], `Scheduled report: ${result.name}`, renderHrEmail({ title: 'Scheduled report', category: 'Reports and analytics', recipientName: person.name, message, actionLabel: 'Open reports', actionUrl: `${FRONT_ENDPOINT}${REPORTS_URL}` }), [file])
      sent += 1
    }
    await sendHrNotification(
      {
        eventKey: REPORT_SCHEDULE_EVENT,
        recipientIds: view.ids,
        entityId: schedule.id,
        code: schedule.name,
        subjectName: result.name,
        modulePath: REPORTS_URL,
        createdBy: schedule.created_by ?? 0,
        viaEmail: false,
        replacements: { '#ReportName': result.name, '#Schedule': schedule.name, '#Rows': result.count },
      },
      deps.notificationRepo,
      transaction,
    )
  }
  return { people: sent, message: `Sent to ${sent} ${sent === 1 ? 'person' : 'people'}, ${rowsOfLast} rows` }
}

/** Runs one schedule and writes down how it ended; a failure is kept on the schedule and never stops the others */
const runOne = async (deps: TDeps, schedule: HrReportSchedule, now: dayjs.Dayjs, actorId: number, transaction: Transaction) => {
  try {
    const result = await deliver(deps, schedule, now, transaction)
    await deps.scheduleRepo.markRun(schedule.id, { day: now.format(DAY), status: 'sent', message: result.message }, transaction)
    await deps.scheduleRepo.addAudit({ action: 'schedule_run', id: schedule.id, name: schedule.name, detail: result.message, actorId }, transaction)
    return { id: schedule.id, name: schedule.name, status: 'sent' as const, message: result.message }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    logger.warn(`Scheduled report ${schedule.id} failed: ${message}`)
    await deps.scheduleRepo.markRun(schedule.id, { day: now.format(DAY), status: 'failed', message }, transaction)
    await deps.scheduleRepo.addAudit({ action: 'schedule_failed', id: schedule.id, name: schedule.name, detail: message.slice(0, 255), actorId }, transaction)
    return { id: schedule.id, name: schedule.name, status: 'failed' as const, message }
  }
}

/** B310: runs every schedule that is due (HR through the API, or the daily job once it is switched on) */
export const reportSchedulesRunUseCase = async (deps: TDeps, transaction: Transaction, now = dayjs(), actorId = 0) => {
  const all = await deps.scheduleRepo.findActiveSchedules(transaction)
  const due = all.filter((s) => isScheduleDue(s, now))
  const runs = []
  for (const schedule of due) runs.push(await runOne(deps, schedule, now, actorId, transaction))
  return { checked: all.length, due: due.length, sent: runs.filter((r) => r.status === 'sent').length, failed: runs.filter((r) => r.status === 'failed').length, runs }
}

/** B310: HR sends one schedule right now (for a test, or when a report is needed outside its time); an active schedule only */
export const reportScheduleRunNowUseCase = async (deps: TDeps, id: number, transaction: Transaction, now = dayjs(), actorId = 0) => {
  const schedule = await deps.scheduleRepo.findScheduleById(id, transaction)
  if (!schedule) throw notFoundError('Schedule', id)
  if (schedule.status !== 'active') throw conflictError('This schedule is cancelled.')
  return runOne(deps, schedule, now, actorId, transaction)
}
