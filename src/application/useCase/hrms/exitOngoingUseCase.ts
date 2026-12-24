import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import { MySqlExitTaskRepository as taskRepo } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExitTaskRepository'

/** Requests that no longer need their clearance tasks */
const CLOSED_REQUESTS = ['cancelled', 'declined', 'reinstated']
const OPEN = ['not_started', 'in_progress']
const STATUSES = ['not_started', 'in_progress', 'completed', 'waived']
const DAY = 'YYYY-MM-DD'

type TQuery = { status?: string; overdue?: boolean; assignee_id?: number; q?: string; page: number; pageSize: number }

/** HR view of the clearance tasks of every running exit: who has to do what, and what is late */
export const exitOngoingListUseCase = async (query: TQuery, transaction: Transaction) => {
  if (query.status && query.status !== 'open' && query.status !== 'all' && !STATUSES.includes(query.status)) throw badRequestError('Unknown status')
  const today = dayjs().format(DAY)
  const statusIn: string[][] = []
  if (!query.status || query.status === 'open') statusIn.push(OPEN)
  else if (query.status !== 'all') statusIn.push([query.status])
  if (query.overdue) statusIn.push(OPEN)

  const result = await taskRepo.listTasks(
    { statusIn, dueBefore: query.overdue ? today : undefined, assigneeId: query.assignee_id, search: query.q?.trim() || undefined },
    CLOSED_REQUESTS,
    { page: query.page, pageSize: query.pageSize },
    transaction,
  )

  const assignees = await peopleByIds(result.rows.map((r) => r.assignee_id), transaction)
  const [notStarted, inProgress, overdue] = await Promise.all([
    taskRepo.countTasks({ statusIn: ['not_started'] }, CLOSED_REQUESTS, transaction),
    taskRepo.countTasks({ statusIn: ['in_progress'] }, CLOSED_REQUESTS, transaction),
    taskRepo.countTasks({ statusIn: OPEN, dueBefore: today }, CLOSED_REQUESTS, transaction),
  ])

  return {
    count: result.count,
    summary: { not_started: notStarted, in_progress: inProgress, open: notStarted + inProgress, overdue },
    rows: result.rows.map((r) => {
      const late = OPEN.includes(r.status) && Boolean(r.due_date) && dayjs(r.due_date).isBefore(dayjs(), 'day')
      return {
        id: r.id,
        exit_request_id: r.exit_request_id,
        request_code: r.exit_request.code ?? null,
        employee: r.exit_request.employee ? { id: r.exit_request.employee.id, code: r.exit_request.employee.code, name: r.exit_request.employee.employee_name } : null,
        last_working_day: r.exit_request.last_working_day,
        activity: r.exit_activity.title,
        activity_type: r.exit_activity.activity_type,
        assignee: r.assignee_id ? { id: r.assignee_id, name: assignees.get(r.assignee_id)?.employee_name ?? '' } : null,
        due_date: r.due_date,
        status: r.status,
        overdue: late,
        days_overdue: late ? dayjs().startOf('day').diff(dayjs(r.due_date), 'day') : 0,
        assignee_comment: r.assignee_comment,
        completed_at: r.completed_at,
      }
    }),
  }
}

/** HR moves a task to somebody else, or waives it (the employee does not have to do it) */
export const exitOngoingUpdateUseCase = async (
  id: number,
  input: { assignee_id?: number; status?: 'waived'; comment?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const row = await taskRepo.findTask(id, transaction)
  if (!row || CLOSED_REQUESTS.includes(row.exit_request.status)) throw notFoundError('Exit task', id)
  if (!OPEN.includes(row.status)) throw conflictError('This task is already closed')
  if (!input.assignee_id && !input.status) throw badRequestError('Choose a new assignee or waive the task')
  const patch: Record<string, unknown> = { updated_by: actorId }
  if (input.assignee_id) {
    if (!(await taskRepo.employeeExists(input.assignee_id, transaction))) throw badRequestError('The new assignee was not found')
    patch.assignee_id = input.assignee_id
  }
  if (input.status === 'waived') {
    const comment = input.comment?.trim()
    if (!comment) throw badRequestError('Give a reason for waiving the task')
    Object.assign(patch, { status: 'waived', assignee_comment: `Waived by HR: ${comment}`, completed_by: actorId, completed_at: new Date() })
  }
  await taskRepo.updateTask(row, patch, transaction)
  return { success: true }
}
