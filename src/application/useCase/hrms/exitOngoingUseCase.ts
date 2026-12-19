import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'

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
  const and: WhereOptions[] = []
  if (!query.status || query.status === 'open') and.push({ status: { [Op.in]: OPEN } })
  else if (query.status !== 'all') and.push({ status: query.status })
  if (query.overdue) and.push({ status: { [Op.in]: OPEN } }, { due_date: { [Op.lt]: today } })
  if (query.assignee_id) and.push({ assignee_id: query.assignee_id })

  const name = query.q?.trim()
  const result = await ExitRequestActivity.findAndCountAll({
    where: { [Op.and]: and },
    include: [
      {
        model: ExitRequest,
        as: 'exit_request',
        required: true,
        where: { status: { [Op.notIn]: CLOSED_REQUESTS } },
        include: [{ model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'], required: Boolean(name), ...(name ? { where: { [Op.or]: [{ employee_name: { [Op.like]: `%${name}%` } }, { code: { [Op.like]: `%${name}%` } }] } } : {}) }],
      },
      { model: ExitActivity, as: 'exit_activity', required: true },
    ],
    order: [['due_date', 'ASC'], ['id', 'ASC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
    transaction,
  })

  const assignees = await peopleByIds(result.rows.map((r) => r.assignee_id), transaction)
  const base: WhereOptions = { '$exit_request.status$': { [Op.notIn]: CLOSED_REQUESTS } }
  const countOf = (extra: WhereOptions) =>
    ExitRequestActivity.count({ where: { [Op.and]: [base, extra] }, include: [{ model: ExitRequest, as: 'exit_request', attributes: [], required: true }], transaction })
  const [notStarted, inProgress, overdue] = await Promise.all([
    countOf({ status: 'not_started' }),
    countOf({ status: 'in_progress' }),
    countOf({ status: { [Op.in]: OPEN }, due_date: { [Op.lt]: today } }),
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
  const row = await ExitRequestActivity.findOne({ where: { id }, include: [{ model: ExitRequest, as: 'exit_request' }], transaction })
  if (!row || CLOSED_REQUESTS.includes(row.exit_request.status)) throw notFoundError('Exit task', id)
  if (!OPEN.includes(row.status)) throw conflictError('This task is already closed')
  if (!input.assignee_id && !input.status) throw badRequestError('Choose a new assignee or waive the task')
  const patch: Record<string, unknown> = { updated_by: actorId }
  if (input.assignee_id) {
    const person = await Employee.findOne({ where: { id: input.assignee_id }, attributes: ['id'], transaction })
    if (!person) throw badRequestError('The new assignee was not found')
    patch.assignee_id = input.assignee_id
  }
  if (input.status === 'waived') {
    const comment = input.comment?.trim()
    if (!comment) throw badRequestError('Give a reason for waiving the task')
    Object.assign(patch, { status: 'waived', assignee_comment: `Waived by HR: ${comment}`, completed_by: actorId, completed_at: new Date() })
  }
  await row.update(patch, { transaction })
  return { success: true }
}
