import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { loadTargetsOfMany } from './exitTargets'

export const ACTIVITY_OWNER = 'exit_activities'

/**
 * Creates the clearance tasks of an approved exit: one row per active activity of the exit mode and per assignee.
 * Assignees that can be resolved from the data (line manager, the exiting employee, named employees) get a row;
 * an activity with nobody resolved is still created, unassigned, so HR can see it. Safe to call twice.
 */
export const generateExitActivities = async (request: ExitRequest, actorId: number, transaction: Transaction) => {
  if (await ExitRequestActivity.count({ where: { exit_request_id: request.id }, transaction })) return 0
  const links = await ExitActivityExitMode.findAll({ where: { exit_mode_id: request.exit_mode_id }, transaction })
  if (!links.length) return 0
  const activities = await ExitActivity.findAll({
    where: { id: { [Op.in]: links.map((l) => l.exit_activity_id) }, is_active: 1 },
    order: [['id', 'ASC']],
    transaction,
  })
  if (!activities.length) return 0
  const employee = await Employee.findByPk(request.employee_id, { attributes: ['id', 'emp_direct_supervisor_name_id'], transaction })
  const targets = await loadTargetsOfMany(ACTIVITY_OWNER, activities.map((a) => a.id), ['assignee'], transaction)

  const rows = activities.flatMap((activity) => {
    const assignee = targets.get(activity.id)?.assignee
    const ids = new Set<number>()
    if (assignee?.self) ids.add(request.employee_id)
    if (assignee?.line_manager && employee?.emp_direct_supervisor_name_id) ids.add(Number(employee.emp_direct_supervisor_name_id))
    ;(assignee?.employee_ids ?? []).forEach((id) => ids.add(id))
    const offset = activity.completion_timing === 'days_before_last_working_day' ? Number(activity.completion_offset_days ?? 0) : 0
    const due_date = dayjs(request.last_working_day).subtract(offset, 'day').format('YYYY-MM-DD')
    return (ids.size ? [...ids] : [null]).map((assignee_id) => ({
      exit_request_id: request.id,
      exit_activity_id: activity.id,
      assignee_id,
      due_date,
      status: 'not_started' as const,
      created_by: actorId,
    }))
  })
  await ExitRequestActivity.bulkCreate(rows, { transaction })
  return rows.length
}
