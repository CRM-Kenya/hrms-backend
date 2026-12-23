import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlExitActivityGeneratorDataRepository as exitActivityGeneratorData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExitActivityGeneratorDataRepository'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { loadTargetsOfMany, TRecipients } from './exitTargets'
import { resolveExitRecipients } from './exitRecipients'

export const ACTIVITY_OWNER = 'exit_activities'

/**
 * Creates the clearance tasks of an approved exit: one task per active activity of the exit mode.
 * The assignee is resolved from the data (line manager, head of department, the exiting employee, named employees, admin role, employee group);
 * an activity with nobody resolved is still created, unassigned, so HR can see it. Safe to call twice.
 */
export const generateExitActivities = async (request: ExitRequest, actorId: number, transaction: Transaction) => {
  if (await exitActivityGeneratorData.exitRequestActivity.count({ where: { exit_request_id: request.id }, transaction })) return 0
  const links = await exitActivityGeneratorData.exitActivityExitMode.findAll({ where: { exit_mode_id: request.exit_mode_id }, transaction })
  if (!links.length) return 0
  const activities = await exitActivityGeneratorData.exitActivity.findAll({
    where: { id: { [Op.in]: links.map((l) => l.exit_activity_id) }, is_active: 1 },
    order: [['id', 'ASC']],
    transaction,
  })
  if (!activities.length) return 0
  const targets = await loadTargetsOfMany(ACTIVITY_OWNER, activities.map((a) => a.id), ['assignee'], transaction)

  const rows: { exit_request_id: number; exit_activity_id: number; assignee_id: number | null; due_date: string; status: 'not_started'; created_by: number }[] = []
  for (const activity of activities) {
    const assignee = targets.get(activity.id)?.assignee
    // the table keeps one task per activity and request (unique key), so the first person picked takes it:
    // line manager, head of department, the employee, named employees, then the admin role / group members
    const priority: Partial<TRecipients>[] = [
      { line_manager: assignee?.line_manager },
      { hod: assignee?.hod },
      { self: assignee?.self },
      { employee_ids: assignee?.employee_ids },
      { admin_role_ids: assignee?.admin_role_ids },
      { employee_group_ids: assignee?.employee_group_ids },
    ]
    let assignee_id: number | null = null
    for (const step of priority) {
      const [first] = await resolveExitRecipients(step, request.employee_id, transaction)
      if (first) {
        assignee_id = first
        break
      }
    }
    const offset = activity.completion_timing === 'days_before_last_working_day' ? Number(activity.completion_offset_days ?? 0) : 0
    const due_date = dayjs(request.last_working_day).subtract(offset, 'day').format('YYYY-MM-DD')
    rows.push({ exit_request_id: request.id, exit_activity_id: activity.id, assignee_id, due_date, status: 'not_started', created_by: actorId })
  }
  await exitActivityGeneratorData.exitRequestActivity.bulkCreate(rows, { transaction })
  return rows.length
}
