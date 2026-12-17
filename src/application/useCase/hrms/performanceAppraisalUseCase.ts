import { literal, Op, Transaction } from 'sequelize'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import { PfPip } from '@/infrastructure/orm/sqlize/models/PfPip'
import { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { asView } from './performanceUseCase'

/*
 * Performance appraisal: the employee rates their active objectives (Self Service), sends the appraisal to
 * their direct supervisor, who rates each objective as the line manager and completes it. Completing
 * writes the final score as a review, so My Reviews and HRMS > Reviews show it.
 */

export const RATING_MAX = 5
type TBody = Record<string, unknown>
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))

/** Line manager = the employee's direct supervisor (the supervisor field of the employee record) */
const isSupervisorOf = async (managerId: number, employeeId: number, transaction?: Transaction) => {
  const employee = await Employee.findByPk(employeeId, { attributes: ['id', 'emp_direct_supervisor_name_id'], transaction })
  return Boolean(employee && employee.emp_direct_supervisor_name_id === managerId)
}

/** The direct supervisor, or the reviewer the appraisal was handed over to */
const canReview = async (managerId: number, appraisal: { employee_id: number | null; data: Record<string, unknown> | null }, transaction?: Transaction) =>
  appraisal.employee_id !== managerId && (Number(appraisal.data?.reviewer_id) === managerId || (appraisal.employee_id !== null && (await isSupervisorOf(managerId, appraisal.employee_id, transaction))))

/* ------------------------------ plans and reviews ------------------------------ */

export const myPipListUseCase = async (employeeId: number) => {
  const rows = await PfPip.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], limit: 200 })
  return rows.map((r) => asView(r))
}

export const myReviewListUseCase = async (employeeId: number) => {
  const rows = await PfReview.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], limit: 200 })
  return rows.map((r) => asView(r))
}

/* -------------------------------- appraisal ---------------------------------- */

const appraisalView = (a: PfAppraisal) => ({
  id: String(a.id),
  cycle_id: String(a.cycle_id),
  employee_id: String(a.employee_id),
  status: a.status,
  submitted_at: (a.data?.submitted_at as string | undefined) ?? null,
  completed_at: (a.data?.completed_at as string | undefined) ?? null,
  final_score: num(a.data?.final_score),
  manager_comment: (a.data?.manager_comment as string | undefined) ?? '',
})

export const myAppraisalListUseCase = async (employeeId: number) => (await PfAppraisal.findAll({ where: { employee_id: employeeId }, limit: 200 })).map(appraisalView)

const activeObjectives = (cycleId: number, employeeId: number, transaction?: Transaction) =>
  PfMyObjective.findAll({ where: { cycle_id: cycleId, employee_id: employeeId, status: 'active' }, order: [['id', 'ASC']], transaction })

export const appraisalSubmitUseCase = async (cycleId: number, employeeId: number, transaction: Transaction) => {
  const [existing, objectives] = await Promise.all([PfAppraisal.findOne({ where: { cycle_id: cycleId, employee_id: employeeId }, transaction }), activeObjectives(cycleId, employeeId, transaction)])
  if (existing) throw conflictError('Appraisal already sent', 'You have already sent your appraisal for this cycle.')
  if (!objectives.length) throw badRequestError('No approved objectives', 'You need approved objectives in this cycle to take an appraisal.')
  const unrated = objectives.filter((o) => !num(o.data?.self_rating)).length
  if (unrated) throw badRequestError('Rate every objective', `Rate ${unrated} more objective${unrated === 1 ? '' : 's'} before submitting.`)
  const row = await PfAppraisal.create({ cycle_id: cycleId, employee_id: employeeId, status: 'submitted', data: { submitted_at: new Date().toISOString() }, created_by: employeeId } as never, { transaction })
  return appraisalView(row)
}

/* ------------------------------ direct supervisor ----------------------------- */

export const teamAppraisalListUseCase = async (managerId: number) => {
  const reports = await Employee.findAll({ where: { emp_direct_supervisor_name_id: managerId }, attributes: ['id'] })
  const ids = reports.map((r) => r.id)
  const handed = literal(`JSON_EXTRACT(data, '$.reviewer_id') = ${Number(managerId)}`)
  const appraisals = await PfAppraisal.findAll({ where: { [Op.or]: [...(ids.length ? [{ employee_id: { [Op.in]: ids } }] : []), handed] }, order: [['id', 'DESC']], limit: 500 })
  if (!ids.length && !appraisals.length) return { team_count: 0, appraisals: [] }
  const employeeIds = [...new Set(appraisals.map((a) => a.employee_id).filter(Boolean))] as number[]
  const cycleIds = [...new Set(appraisals.map((a) => a.cycle_id).filter(Boolean))] as number[]
  const [people, cycles, objectives] = await Promise.all([
    peopleByIds(appraisals.map((a) => a.employee_id)),
    cycleIds.length ? PfCycle.findAll({ where: { id: { [Op.in]: cycleIds } } }) : [],
    appraisals.length ? PfMyObjective.findAll({ where: { status: 'active', employee_id: { [Op.in]: employeeIds }, cycle_id: { [Op.in]: cycleIds } }, order: [['id', 'ASC']] }) : [],
  ])
  const cycle = new Map(cycles.map((c) => [c.id, c.data as TBody]))
  return {
    team_count: ids.length,
    appraisals: appraisals.map((a) => {
      const p = people.get(a.employee_id ?? 0)
      return {
        ...appraisalView(a),
        potential_rating: num(a.data?.potential_rating),
        handed_over: Number(a.data?.reviewer_id) === managerId && !ids.includes(a.employee_id ?? 0),
        cycle_title: String(cycle.get(a.cycle_id ?? 0)?.title ?? ''),
        employee: p ? { id: p.id, name: p.employee_name, code: p.code, position: p.designation } : null,
        objectives: objectives
          .filter((o) => o.employee_id === a.employee_id && o.cycle_id === a.cycle_id)
          .map((o) => ({
            id: String(o.id),
            title: String(o.data?.title ?? ''),
            perspective: String(o.data?.perspective ?? ''),
            weight: Number(o.data?.weight ?? 0),
            target: o.data?.target ?? null,
            actual: o.data?.actual ?? null,
            progress: String(o.data?.progress ?? ''),
            self_rating: num(o.data?.self_rating),
            self_comment: String(o.data?.self_comment ?? ''),
            manager_rating: num(o.data?.manager_rating),
            manager_comment: String(o.data?.manager_comment ?? ''),
          })),
      }
    }),
  }
}

export const teamObjectiveRateUseCase = async (objectiveId: number, input: { rating: number; comment?: string }, managerId: number, transaction: Transaction) => {
  const objective = await PfMyObjective.findByPk(objectiveId, { transaction })
  if (!objective || objective.status !== 'active' || !objective.employee_id || !objective.cycle_id) throw notFoundError('Objective', objectiveId)
  const appraisal = await PfAppraisal.findOne({ where: { cycle_id: objective.cycle_id, employee_id: objective.employee_id }, transaction })
  if (!appraisal || !(await canReview(managerId, appraisal, transaction))) throw notFoundError('Objective', objectiveId)
  if (appraisal.status !== 'submitted') throw conflictError('Appraisal is not open for rating', 'The employee has not sent the appraisal yet, or it is already completed.')
  objective.data = { ...(objective.data ?? {}), manager_rating: input.rating, manager_comment: input.comment?.trim() ?? '' }
  objective.updated_by = managerId
  await objective.save({ transaction })
  return { id: String(objective.id), manager_rating: input.rating }
}

export const appraisalCompleteUseCase = async (appraisalId: number, input: { comment?: string; potential?: number }, managerId: number, transaction: Transaction) => {
  const comment = input.comment
  const appraisal = await PfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !appraisal.employee_id || !appraisal.cycle_id) throw notFoundError('Appraisal', appraisalId)
  if (!(await canReview(managerId, appraisal, transaction))) throw notFoundError('Appraisal', appraisalId)
  if (appraisal.status !== 'submitted') throw conflictError('This appraisal is already completed')
  const [objectives, cycle] = await Promise.all([activeObjectives(appraisal.cycle_id, appraisal.employee_id, transaction), PfCycle.findByPk(appraisal.cycle_id, { transaction })])
  const missing = objectives.filter((o) => !num(o.data?.manager_rating)).length
  if (!objectives.length || missing) throw badRequestError('Rate every objective', `${missing} objective${missing === 1 ? ' has' : 's have'} no line manager rating yet.`)
  const weight = objectives.reduce((s, o) => s + Number(o.data?.weight ?? 0), 0)
  const average = weight > 0 ? objectives.reduce((s, o) => s + Number(o.data?.weight ?? 0) * Number(o.data?.manager_rating), 0) / weight : objectives.reduce((s, o) => s + Number(o.data?.manager_rating), 0) / objectives.length
  const max = Number((cycle?.data as TBody | undefined)?.max_score_limit ?? 100)
  const finalScore = Number(((average / RATING_MAX) * max).toFixed(2))
  appraisal.status = 'completed'
  appraisal.data = { ...(appraisal.data ?? {}), final_score: finalScore, manager_comment: comment?.trim() ?? '', ...(input.potential ? { potential_rating: input.potential } : {}), completed_at: new Date().toISOString(), completed_by: managerId }
  appraisal.updated_by = managerId
  await appraisal.save({ transaction })

  // the result shows up as a completed review of the employee
  const [manager, periods] = [await Employee.findByPk(managerId, { attributes: ['employee_name'], transaction }), ((cycle?.data as TBody | undefined)?.periods as { name?: string }[] | undefined) ?? []]
  const review = await PfReview.findOne({ where: { cycle_id: appraisal.cycle_id, employee_id: appraisal.employee_id, status: { [Op.ne]: 'Completed' } }, transaction })
  const reviewData = { period: periods[0]?.name ?? String((cycle?.data as TBody | undefined)?.title ?? ''), reviewer: manager?.employee_name ?? '', score: finalScore }
  if (review) {
    review.status = 'Completed'
    review.data = { ...(review.data ?? {}), ...reviewData }
    await review.save({ transaction })
  } else {
    await PfReview.create({ cycle_id: appraisal.cycle_id, employee_id: appraisal.employee_id, status: 'Completed', data: reviewData, created_by: managerId } as never, { transaction })
  }
  return appraisalView(appraisal)
}

/** the line manager's potential rating (1 to 5) can be set or changed on a completed appraisal */
export const appraisalPotentialUseCase = async (appraisalId: number, potential: number, managerId: number, transaction: Transaction) => {
  const appraisal = await PfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !(await canReview(managerId, appraisal, transaction))) throw notFoundError('Appraisal', appraisalId)
  appraisal.data = { ...(appraisal.data ?? {}), potential_rating: potential }
  appraisal.updated_by = managerId
  await appraisal.save({ transaction })
  return { id: String(appraisal.id), potential_rating: potential }
}

/** hand a sent appraisal over to another reviewer (the supervisor keeps access) */
export const appraisalRerouteUseCase = async (appraisalId: number, reviewerId: number, managerId: number, transaction: Transaction) => {
  const appraisal = await PfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !appraisal.employee_id || !(await canReview(managerId, appraisal, transaction))) throw notFoundError('Appraisal', appraisalId)
  if (appraisal.status !== 'submitted') throw conflictError('Only a sent appraisal can be handed over')
  if (reviewerId === appraisal.employee_id) throw badRequestError('Choose someone else', 'The employee cannot review their own appraisal.')
  if (!(await Employee.findByPk(reviewerId, { attributes: ['id'], transaction }))) throw notFoundError('Employee', reviewerId)
  appraisal.data = { ...(appraisal.data ?? {}), reviewer_id: reviewerId }
  appraisal.updated_by = managerId
  await appraisal.save({ transaction })
  return { id: String(appraisal.id), reviewer_id: reviewerId }
}
