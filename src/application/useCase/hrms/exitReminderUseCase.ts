import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { sendHrNotification } from './hrNotificationUseCase'
import { loadTargetsOfMany } from './exitTargets'
import { resolveExitRecipients } from './exitRecipients'
import { ACTIVITY_OWNER } from './exitActivityGenerator'

export const EXIT_ACTIVITY_EVENTS = { reminder: 'exit.activity.reminder', escalation: 'exit.activity.escalation' } as const
const OPEN = ['not_started', 'in_progress']
const RUNNING_REQUESTS = ['approved', 'ongoing']
const TASKS_URL = '/hrms/exit/ongoing-activities'
const DAY = 'YYYY-MM-DD'

/** The reminder number that is due on a day: the first one `daysBefore` days before the due date, then one per day / week */
export const dueReminderCount = (dueDate: string, daysBefore: number, frequency: 'daily' | 'weekly' | null, now: dayjs.Dayjs) => {
  const start = dayjs(dueDate).subtract(daysBefore, 'day').startOf('day')
  const today = now.startOf('day')
  if (today.isBefore(start)) return 0
  const step = frequency === 'weekly' ? 7 : 1
  return Math.floor(today.diff(start, 'day') / step) + 1
}

/**
 * Reminders and escalation of the clearance tasks (run by the daily job, or by HR through the API).
 * A reminder goes to the task's assignee (when the activity reminds the assignee) and to the people picked as
 * reminder recipients; it starts `reminder_days_before` days before the due date and repeats daily / weekly.
 * After `reminders_before_escalation` reminders an unfinished task is escalated once to the escalation recipients.
 * A run sends at most one reminder per task and catches up on the ones missed while the job was off, so running it
 * twice in a day sends nothing the second time.
 */
export const exitActivityRemindersUseCase = async (transaction: Transaction, now = dayjs(), actorId = 0) => {
  const tasks = await ExitRequestActivity.findAll({
    where: { status: { [Op.in]: OPEN }, due_date: { [Op.ne]: null } } as never,
    include: [
      { model: ExitRequest, as: 'exit_request', required: true, where: { status: { [Op.in]: RUNNING_REQUESTS } } },
      { model: ExitActivity, as: 'exit_activity', required: true, where: { is_active: 1, reminder_enabled: 1 } },
    ],
    order: [['id', 'ASC']],
    transaction,
  })
  if (!tasks.length) return { checked: 0, reminded: 0, escalated: 0 }
  const targets = await loadTargetsOfMany(ACTIVITY_OWNER, [...new Set(tasks.map((t) => t.exit_activity_id))], ['reminder', 'reminder_assignee', 'escalation'], transaction)
  const people = await Employee.findAll({
    where: { id: { [Op.in]: [...new Set(tasks.flatMap((t) => [t.exit_request.employee_id, t.assignee_id ?? 0]).filter(Boolean))] } },
    attributes: ['id', 'employee_name'],
    transaction,
    orgScopeOff: true,
  } as never)
  const nameOf = new Map(people.map((p) => [p.id, p.employee_name]))

  let reminded = 0
  let escalated = 0
  for (const task of tasks) {
    const activity = task.exit_activity
    const request = task.exit_request
    const due = dayjs(task.due_date).format(DAY)
    const wanted = dueReminderCount(due, activity.reminder_days_before ?? 0, activity.reminder_frequency, now)
    const sent = task.reminder_count ?? 0
    const replacements = {
      '#EmployeeName': nameOf.get(request.employee_id),
      '#Activity': activity.title,
      '#DueDate': dayjs(due).format('DD MMM YYYY'),
      '#Assignee': task.assignee_id ? nameOf.get(task.assignee_id) : 'Nobody yet',
    }
    const notify = (eventKey: string, recipientIds: number[]) =>
      sendHrNotification(
        { eventKey, recipientIds, entityId: task.id, code: request.code, subjectName: nameOf.get(request.employee_id), modulePath: TASKS_URL, createdBy: actorId, replacements },
        MySqlHrNotificationRepository,
        transaction,
      )

    let count = sent
    if (wanted > sent) {
      const mine = targets.get(task.exit_activity_id)
      const recipients = new Set<number>(await resolveExitRecipients(mine?.reminder, request.employee_id, transaction))
      if (mine?.reminder_assignee.self && task.assignee_id) recipients.add(task.assignee_id)
      if (recipients.size) {
        await notify(EXIT_ACTIVITY_EVENTS.reminder, [...recipients])
        reminded += 1
      }
      count = wanted
      await task.update({ reminder_count: count }, { transaction })
    }
    const after = activity.reminders_before_escalation ?? 1
    if (activity.escalate && !task.escalated_at && count >= after) {
      const recipients = await resolveExitRecipients(targets.get(task.exit_activity_id)?.escalation, request.employee_id, transaction)
      if (recipients.length) {
        await notify(EXIT_ACTIVITY_EVENTS.escalation, recipients)
        await task.update({ escalated_at: new Date() }, { transaction })
        escalated += 1
      }
    }
  }
  return { checked: tasks.length, reminded, escalated }
}
