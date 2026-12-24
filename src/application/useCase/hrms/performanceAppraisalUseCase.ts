import { literal, Op, Transaction } from 'sequelize'
import type { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import { mySqlPerformanceAppraisalDataRepository as performanceAppraisalData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceAppraisalDataRepository'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { asView, omit } from './performanceUseCase'
import { loadRules, on, TRules } from './performanceRules'
import { canAct, stageApprovers, workflowStages } from './performanceWorkflow'
import { forbiddenError } from './leaveCommon'
import { isParticipant } from './performanceParticipants'
import { employeeOrganizationId, reachesOrganization } from './performanceOrganization'
import { wrapInTransaction } from '@/infrastructure/orm/sqlize'
import { isHrAdmin } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import { calibrationView, reassessmentData } from './performanceCalibrationUseCase'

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
  const employee = await performanceAppraisalData.employee.findByPk(employeeId, { attributes: ['id', 'emp_direct_supervisor_name_id'], transaction })
  return Boolean(employee && employee.emp_direct_supervisor_name_id === managerId)
}

/** The direct supervisor, or the reviewer the appraisal was handed over to */
const canReview = async (managerId: number, appraisal: { employee_id: number | null; data: Record<string, unknown> | null }, transaction?: Transaction) =>
  appraisal.employee_id !== managerId && (Number(appraisal.data?.reviewer_id) === managerId || (appraisal.employee_id !== null && (await isSupervisorOf(managerId, appraisal.employee_id, transaction))))

/* ------------------------------ plans and reviews ------------------------------ */

export const myPipListUseCase = async (employeeId: number) => {
  const rows = await performanceAppraisalData.pfPip.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], limit: 200 })
  return rows.map((r) => asView(r))
}

export const myReviewListUseCase = async (employeeId: number) => {
  const rows = await performanceAppraisalData.pfReview.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], limit: 200 })
  return rows.map((r) => asView(r))
}

/* -------------------------------- appraisal ---------------------------------- */

const appraisalView = (a: PfAppraisal) => ({
  id: String(a.id),
  cycle_id: String(a.cycle_id),
  employee_id: String(a.employee_id),
  status: a.status,
  stage: (a.data?.stage as string | undefined) ?? null,
  submitted_at: (a.data?.submitted_at as string | undefined) ?? null,
  completed_at: (a.data?.completed_at as string | undefined) ?? null,
  final_score: a.status === 'completed' ? num(a.data?.final_score) : null,
  manager_comment: a.status === 'completed' ? ((a.data?.manager_comment as string | undefined) ?? '') : '',
  ...calibrationView(a),
})

export const myAppraisalListUseCase = async (employeeId: number) => (await performanceAppraisalData.pfAppraisal.findAll({ where: { employee_id: employeeId }, limit: 200 })).map(appraisalView)

const activeObjectives = (cycleId: number, employeeId: number, transaction?: Transaction) =>
  performanceAppraisalData.pfMyObjective.findAll({ where: { cycle_id: cycleId, employee_id: employeeId, status: 'active' }, order: [['id', 'ASC']], transaction })

export const appraisalSubmitUseCase = async (cycleId: number, employeeId: number, transaction: Transaction) => {
  const [existing, objectives, rules, cycle] = await Promise.all([
    performanceAppraisalData.pfAppraisal.findOne({ where: { cycle_id: cycleId, employee_id: employeeId }, transaction }),
    activeObjectives(cycleId, employeeId, transaction),
    loadRules(transaction),
    performanceAppraisalData.pfCycle.findByPk(cycleId, { transaction }),
  ])
  if (!cycle) throw notFoundError('Appraisal cycle', cycleId)
  if ((cycle.data as TBody)?.is_archived) throw forbiddenError('Appraisal cycle is closed', 'This appraisal cycle is archived.')
  if (!(await isParticipant((cycle.data as TBody)?.participants, employeeId, transaction)))
    throw forbiddenError('Not in this cycle', 'You are not one of the participants of this appraisal cycle.')
  if (!reachesOrganization(cycle.organization_id, await employeeOrganizationId(employeeId, transaction)))
    throw forbiddenError('Not in this cycle', 'This appraisal cycle belongs to another organization.')
  if (existing && existing.status !== 'returned') throw conflictError('Appraisal already sent', 'You have already sent your appraisal for this cycle.')
  if (!objectives.length) throw badRequestError('No approved objectives', 'You need approved objectives in this cycle to take an appraisal.')
  if (on(rules, 'ga_score_all_obj')) {
    const unrated = objectives.filter((o) => !num(o.data?.self_rating)).length
    if (unrated) throw badRequestError('Rate every objective', `Rate ${unrated} more objective${unrated === 1 ? '' : 's'} before submitting.`)
  }
  if (on(rules, 'go_allow_comments') && (on(rules, 'go_emp_comment_kr') || on(rules, 'go_emp_comment_obj'))) {
    const bare = objectives.filter((o) => !String(o.data?.self_comment ?? '').trim()).length
    if (bare) throw badRequestError('Comments are required', `Write a comment on ${bare} more objective${bare === 1 ? '' : 's'} before submitting.`)
  }
  const sentAt = new Date().toISOString()
  if (existing) {
    existing.status = 'submitted'
    existing.data = { ...(existing.data ?? {}), submitted_at: sentAt, stage: null, trail: [...((existing.data?.trail as unknown[]) ?? []), { stage: 'Employee', action: 'resubmitted', by: employeeId, at: sentAt }] }
    existing.updated_by = employeeId
    await existing.save({ transaction })
    return appraisalView(existing)
  }
  const row = await performanceAppraisalData.pfAppraisal.create({ cycle_id: cycleId, employee_id: employeeId, status: 'submitted', data: { submitted_at: sentAt }, created_by: employeeId } as never, { transaction })
  return appraisalView(row)
}

/* ------------------------------ direct supervisor ----------------------------- */

/** appraisals with the employee, the cycle, every objective with both ratings and the trail of decisions */
const detailViews = async (appraisals: PfAppraisal[]) => {
  const employeeIds = [...new Set(appraisals.map((a) => a.employee_id).filter(Boolean))] as number[]
  const cycleIds = [...new Set(appraisals.map((a) => a.cycle_id).filter(Boolean))] as number[]
  const trailIds = appraisals.flatMap((a) => ((a.data?.trail as { by?: number }[] | undefined) ?? []).map((t) => t.by))
  const [people, cycles, objectives] = await Promise.all([
    peopleByIds([...appraisals.map((a) => a.employee_id), ...trailIds]),
    cycleIds.length ? performanceAppraisalData.pfCycle.findAll({ where: { id: { [Op.in]: cycleIds } } }) : [],
    appraisals.length ? performanceAppraisalData.pfMyObjective.findAll({ where: { status: 'active', employee_id: { [Op.in]: employeeIds }, cycle_id: { [Op.in]: cycleIds } }, order: [['id', 'ASC']] }) : [],
  ])
  const cycle = new Map(cycles.map((c) => [c.id, c.data as TBody]))
  return appraisals.map((a) => {
    const p = people.get(a.employee_id ?? 0)
    return {
      ...appraisalView(a),
      potential_rating: num(a.data?.potential_rating),
      calculated_score: num(a.data?.final_score),
      cycle_title: String(cycle.get(a.cycle_id ?? 0)?.title ?? ''),
      max_score: Number(cycle.get(a.cycle_id ?? 0)?.max_score_limit ?? 100),
      employee: p ? { id: p.id, name: p.employee_name, code: p.code, position: p.designation } : null,
      trail: ((a.data?.trail as { stage: string; action: string; by?: number; at: string; comment?: string; recommendation?: string }[] | undefined) ?? []).map((t) => ({ ...t, by_name: t.by ? (people.get(t.by)?.employee_name ?? '') : '' })),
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
  })
}

export const teamAppraisalListUseCase = async (managerId: number) => {
  const reports = await performanceAppraisalData.employee.findAll({ where: { emp_direct_supervisor_name_id: managerId }, attributes: ['id'] })
  const ids = reports.map((r) => r.id)
  const handed = literal(`JSON_EXTRACT(data, '$.reviewer_id') = ${Number(managerId)}`)
  const appraisals = await performanceAppraisalData.pfAppraisal.findAll({ where: { [Op.or]: [...(ids.length ? [{ employee_id: { [Op.in]: ids } }] : []), handed] }, order: [['id', 'DESC']], limit: 500 })
  if (!ids.length && !appraisals.length) return { team_count: 0, appraisals: [] }
  const details = await detailViews(appraisals)
  return { team_count: ids.length, appraisals: details.map((d) => ({ ...d, handed_over: Number(appraisals.find((a) => String(a.id) === d.id)?.data?.reviewer_id) === managerId && !ids.includes(Number(d.employee?.id ?? 0)) })) }
}

export const teamObjectiveRateUseCase = async (objectiveId: number, input: { rating: number; comment?: string }, managerId: number, transaction: Transaction) => {
  const objective = await performanceAppraisalData.pfMyObjective.findByPk(objectiveId, { transaction })
  if (!objective || objective.status !== 'active' || !objective.employee_id || !objective.cycle_id) throw notFoundError('Objective', objectiveId)
  const appraisal = await performanceAppraisalData.pfAppraisal.findOne({ where: { cycle_id: objective.cycle_id, employee_id: objective.employee_id }, transaction })
  if (!appraisal || !(await canReview(managerId, appraisal, transaction))) throw notFoundError('Objective', objectiveId)
  if (appraisal.status !== 'submitted') throw conflictError('Appraisal is not open for rating', 'The employee has not sent the appraisal yet, or it is already completed.')
  const rules = await loadRules(transaction)
  if (on(rules, 'go_allow_comments') && (on(rules, 'go_lm_comment_kr') || on(rules, 'go_lm_comment_obj')) && !input.comment?.trim()) throw badRequestError('A comment is required', 'Write a comment with your rating.')
  objective.data = { ...(objective.data ?? {}), manager_rating: input.rating, manager_comment: input.comment?.trim() ?? '' }
  objective.updated_by = managerId
  await objective.save({ transaction })
  return { id: String(objective.id), manager_rating: input.rating }
}

type TTrail = { stage: string; action: string; by?: number; at: string; comment?: string; recommendation?: string }
const addTrail = (appraisal: PfAppraisal, entry: Omit<TTrail, 'at'>) => ({ trail: [...((appraisal.data?.trail as TTrail[] | undefined) ?? []), { ...entry, at: new Date().toISOString() }] })

/** the appraisal is through every stage: it becomes a completed review of the employee */
const finalizeAppraisal = async (appraisal: PfAppraisal, cycle: PfCycle | null, actorId: number, transaction: Transaction) => {
  appraisal.status = 'completed'
  appraisal.data = { ...(appraisal.data ?? {}), stage: null, completed_at: new Date().toISOString() }
  appraisal.updated_by = actorId
  await appraisal.save({ transaction })
  const reviewerId = Number(appraisal.data?.lm_id ?? actorId)
  const [reviewer, periods] = [await performanceAppraisalData.employee.findByPk(reviewerId, { attributes: ['employee_name'], transaction }), ((cycle?.data as TBody | undefined)?.periods as { name?: string }[] | undefined) ?? []]
  const review = await performanceAppraisalData.pfReview.findOne({ where: { cycle_id: appraisal.cycle_id, employee_id: appraisal.employee_id, status: { [Op.ne]: 'Completed' } }, transaction })
  const reviewData = { period: periods[0]?.name ?? String((cycle?.data as TBody | undefined)?.title ?? ''), reviewer: reviewer?.employee_name ?? '', score: num(appraisal.data?.final_score) }
  if (review) {
    review.status = 'Completed'
    review.data = { ...(review.data ?? {}), ...reviewData }
    await review.save({ transaction })
  } else {
    await performanceAppraisalData.pfReview.create({ cycle_id: appraisal.cycle_id, employee_id: appraisal.employee_id, status: 'Completed', data: reviewData, created_by: actorId } as never, { transaction })
  }
}

/** moves the appraisal to the next stage that has somebody to do it, or completes it */
const advance = async (appraisal: PfAppraisal, cycle: PfCycle | null, rules: TRules, fromIndex: number, actorId: number, transaction: Transaction) => {
  const stages = await workflowStages(rules, transaction)
  for (let i = fromIndex; i < stages.length; i++) {
    const stage = stages[i]!
    if (await stageApprovers(stage.role, appraisal, cycle, transaction)) {
      appraisal.status = 'review'
      appraisal.data = { ...(appraisal.data ?? {}), stage: stage.role, stage_index: i }
      appraisal.updated_by = actorId
      await appraisal.save({ transaction })
      return
    }
    appraisal.data = { ...(appraisal.data ?? {}), ...addTrail(appraisal, { stage: stage.role, action: 'skipped (nobody to do this step)' }) }
  }
  await finalizeAppraisal(appraisal, cycle, actorId, transaction)
}

export const appraisalCompleteUseCase = async (appraisalId: number, input: { comment?: string; potential?: number }, managerId: number, transaction: Transaction) => {
  const appraisal = await performanceAppraisalData.pfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !appraisal.employee_id || !appraisal.cycle_id) throw notFoundError('Appraisal', appraisalId)
  if (!(await canReview(managerId, appraisal, transaction))) throw notFoundError('Appraisal', appraisalId)
  if (appraisal.status !== 'submitted') throw conflictError('This appraisal is not waiting for the line manager')
  const [objectives, cycle, rules] = await Promise.all([activeObjectives(appraisal.cycle_id, appraisal.employee_id, transaction), performanceAppraisalData.pfCycle.findByPk(appraisal.cycle_id, { transaction }), loadRules(transaction)])
  const missing = objectives.filter((o) => !num(o.data?.manager_rating)).length
  if (!objectives.length || missing) throw badRequestError('Rate every objective', `${missing} objective${missing === 1 ? ' has' : 's have'} no line manager rating yet.`)
  const weight = objectives.reduce((s, o) => s + Number(o.data?.weight ?? 0), 0)
  const average = weight > 0 ? objectives.reduce((s, o) => s + Number(o.data?.weight ?? 0) * Number(o.data?.manager_rating), 0) / weight : objectives.reduce((s, o) => s + Number(o.data?.manager_rating), 0) / objectives.length
  const max = Number((cycle?.data as TBody | undefined)?.max_score_limit ?? 100)
  const finalScore = Number(((average / RATING_MAX) * max).toFixed(Math.min(4, Math.max(0, Number(rules.decimal_point ?? 0)))))
  appraisal.data = {
    ...(appraisal.data ?? {}),
    final_score: finalScore,
    manager_comment: input.comment?.trim() ?? '',
    lm_id: managerId,
    ...(input.potential ? { potential_rating: input.potential } : {}),
    ...addTrail(appraisal, { stage: 'Line Manager', action: 'completed the ratings', by: managerId, comment: input.comment?.trim() }),
  }
  await advance(appraisal, cycle, rules, 0, managerId, transaction)
  await appraisal.save({ transaction })
  return appraisalView(appraisal)
}

/** the line manager sends a self-appraisal back to the employee (when Settings allow it) */
export const appraisalRejectUseCase = async (appraisalId: number, comment: string, managerId: number, transaction: Transaction) => {
  const appraisal = await performanceAppraisalData.pfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !(await canReview(managerId, appraisal, transaction))) throw notFoundError('Appraisal', appraisalId)
  if (appraisal.status !== 'submitted') throw conflictError('Only a sent appraisal can be sent back')
  const rules = await loadRules(transaction)
  if (!on(rules, 'ga_lm_reject')) throw forbiddenError('Sending back is switched off', 'Line managers cannot reject a self-appraisal. Change this in Performance Settings > Appraisal.')
  appraisal.status = 'returned'
  appraisal.data = { ...(appraisal.data ?? {}), ...addTrail(appraisal, { stage: 'Line Manager', action: 'sent back to the employee', by: managerId, comment: comment.trim() }) }
  appraisal.updated_by = managerId
  await appraisal.save({ transaction })
  return appraisalView(appraisal)
}

/* ------------------------------- later stages -------------------------------- */

/** appraisals waiting for the signed-in employee at a later stage of the workflow */
export const myApprovalListUseCase = async (actorId: number, transaction?: Transaction) => {
  const [waiting, admin] = [await performanceAppraisalData.pfAppraisal.findAll({ where: { status: 'review' }, order: [['id', 'ASC']], limit: 500 }), await wrapInTransaction((t) => isHrAdmin(actorId, t))]
  const rules = await loadRules()
  const stages = await workflowStages(rules)
  const cycles = await performanceAppraisalData.pfCycle.findAll({ where: { id: { [Op.in]: [...new Set(waiting.map((a) => a.cycle_id).filter(Boolean))] as number[] } } })
  const mine: PfAppraisal[] = []
  for (const a of waiting) {
    if (a.employee_id === actorId) continue
    const approvers = await stageApprovers(String(a.data?.stage ?? ''), a, cycles.find((c) => c.id === a.cycle_id) ?? null, transaction)
    if (approvers && (approvers.ids.includes(actorId) || (approvers.admin && admin))) mine.push(a)
  }
  const details = await detailViews(mine)
  return details.map((d) => ({ ...d, actions: stages.find((s) => s.role === d.stage)?.actions ?? [], decider: true }))
}

export const approvalDecisionUseCase = async (appraisalId: number, input: { action: 'approve' | 'return'; comment?: string; recommendation_id?: string }, actorId: number, transaction: Transaction) => {
  const appraisal = await performanceAppraisalData.pfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || appraisal.status !== 'review' || !appraisal.employee_id || !appraisal.cycle_id || appraisal.employee_id === actorId) throw notFoundError('Appraisal', appraisalId)
  const [cycle, rules] = await Promise.all([performanceAppraisalData.pfCycle.findByPk(appraisal.cycle_id, { transaction }), loadRules(transaction)])
  const stages = await workflowStages(rules, transaction)
  const index = Number(appraisal.data?.stage_index ?? -1)
  const stage = stages[index]
  const approvers = stage ? await stageApprovers(stage.role, appraisal, cycle, transaction) : null
  if (!stage || !approvers || !(await canAct(actorId, approvers, transaction))) throw notFoundError('Appraisal', appraisalId)
  const comment = input.comment?.trim() ?? ''

  if (input.action === 'return') {
    if (!comment) throw badRequestError('A comment is required', 'Say why the appraisal is sent back to the line manager.')
    appraisal.status = 'submitted'
    appraisal.data = { ...(appraisal.data ?? {}), stage: null, ...addTrail(appraisal, { stage: stage.role, action: 'sent back to the line manager', by: actorId, comment }) }
    appraisal.updated_by = actorId
    await appraisal.save({ transaction })
    return appraisalView(appraisal)
  }

  if (stage.actions.includes('Attestation') && !comment) throw badRequestError('A comment is required', 'This step needs a comment (attestation).')
  let recommendation: string | undefined
  if (stage.actions.includes('Recommendation')) {
    if (!input.recommendation_id) throw badRequestError('Choose a recommendation', 'This step needs a recommendation.')
    const saved = (await performanceAppraisalData.pfSetting.findOne({ where: { skey: 'recommendations' }, transaction }))?.svalue as { id: string; title: string; active: boolean }[] | undefined
    const found = saved?.find((r) => r.id === input.recommendation_id)
    if (saved && (!found || !found.active)) throw badRequestError('Choose an active recommendation')
    recommendation = found?.title ?? input.recommendation_id
  }
  const decider = approvers.admin || approvers.deciders.includes(actorId)
  if (!decider) {
    const voted = ((appraisal.data?.trail as TTrail[] | undefined) ?? []).some((t) => t.stage === stage.role && t.by === actorId && t.action === 'approved')
    if (voted) throw conflictError('You already gave your view on this appraisal')
    appraisal.data = { ...(appraisal.data ?? {}), ...addTrail(appraisal, { stage: stage.role, action: 'approved', by: actorId, comment, recommendation }) }
    appraisal.updated_by = actorId
    await appraisal.save({ transaction })
    return appraisalView(appraisal)
  }
  appraisal.data = { ...(appraisal.data ?? {}), ...addTrail(appraisal, { stage: stage.role, action: 'approved', by: actorId, comment, recommendation }) }
  await advance(appraisal, cycle, rules, index + 1, actorId, transaction)
  await appraisal.save({ transaction })
  return appraisalView(appraisal)
}

/** the line manager's potential rating (1 to 5) can be set or changed on a completed appraisal */
export const appraisalPotentialUseCase = async (appraisalId: number, potential: number, managerId: number, transaction: Transaction) => {
  const appraisal = await performanceAppraisalData.pfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !(await canReview(managerId, appraisal, transaction))) throw notFoundError('Appraisal', appraisalId)
  appraisal.data = { ...(appraisal.data ?? {}), potential_rating: potential }
  appraisal.updated_by = managerId
  await appraisal.save({ transaction })
  return { id: String(appraisal.id), potential_rating: potential }
}

/** hand a sent appraisal over to another reviewer (the supervisor keeps access) */
export const appraisalRerouteUseCase = async (appraisalId: number, reviewerId: number, managerId: number, transaction: Transaction) => {
  const appraisal = await performanceAppraisalData.pfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !appraisal.employee_id || !(await canReview(managerId, appraisal, transaction))) throw notFoundError('Appraisal', appraisalId)
  if (appraisal.status !== 'submitted') throw conflictError('Only a sent appraisal can be handed over')
  if (reviewerId === appraisal.employee_id) throw badRequestError('Choose someone else', 'The employee cannot review their own appraisal.')
  if (!(await performanceAppraisalData.employee.findByPk(reviewerId, { attributes: ['id'], transaction }))) throw notFoundError('Employee', reviewerId)
  appraisal.data = { ...(appraisal.data ?? {}), reviewer_id: reviewerId }
  appraisal.updated_by = managerId
  await appraisal.save({ transaction })
  return { id: String(appraisal.id), reviewer_id: reviewerId }
}

/* ------------------------------- HR tracking --------------------------------- */

const lastActivity = (a: PfAppraisal) => {
  const trail = (a.data?.trail as TTrail[] | undefined) ?? []
  return trail.length ? trail[trail.length - 1]!.at : ((a.data?.submitted_at as string | undefined) ?? null)
}

/** every appraisal of a cycle with the stage it is at, who it is waiting for and for how long (HR) */
export const appraisalTrackingUseCase = async (filter: { cycle_id?: number; status?: string }) => {
  const where: Record<string, unknown> = {}
  if (filter.cycle_id) where.cycle_id = filter.cycle_id
  if (filter.status) where.status = filter.status
  const appraisals = await performanceAppraisalData.pfAppraisal.findAll({ where, order: [['id', 'DESC']], limit: 500 })
  if (!appraisals.length) return []
  const [details, rules, cycles] = await Promise.all([
    detailViews(appraisals),
    loadRules(),
    performanceAppraisalData.pfCycle.findAll({ where: { id: { [Op.in]: [...new Set(appraisals.map((a) => a.cycle_id).filter(Boolean))] as number[] } } }),
  ])
  const stages = await workflowStages(rules)
  const supervisors = await performanceAppraisalData.employee.findAll({ where: { id: { [Op.in]: appraisals.map((a) => a.employee_id).filter(Boolean) as number[] } }, attributes: ['id', 'emp_direct_supervisor_name_id'], raw: true })
  const waitingIds = new Map<number, number[]>()
  const adminStage = new Set<number>()
  for (const a of appraisals) {
    if (a.status === 'submitted') {
      const lm = Number(a.data?.reviewer_id ?? supervisors.find((e) => e.id === a.employee_id)?.emp_direct_supervisor_name_id ?? 0)
      waitingIds.set(a.id, lm ? [lm] : [])
    } else if (a.status === 'review') {
      const approvers = await stageApprovers(String(a.data?.stage ?? ''), a, cycles.find((c) => c.id === a.cycle_id) ?? null)
      waitingIds.set(a.id, approvers?.ids ?? [])
      if (approvers?.admin) adminStage.add(a.id)
    }
  }
  const people = await peopleByIds([...waitingIds.values()].flat())
  return details.map((d) => {
    const a = appraisals.find((x) => String(x.id) === d.id)!
    const at = lastActivity(a)
    const waiting_on = adminStage.has(a.id) ? ['HRMS admins'] : (waitingIds.get(a.id) ?? []).map((id) => people.get(id)?.employee_name ?? `#${id}`)
    const stageNames = ['Line Manager', ...stages.map((s) => s.role)]
    return {
      ...d,
      stage_label: a.status === 'submitted' ? 'Line Manager' : a.status === 'review' ? String(a.data?.stage ?? '') : null,
      stage_position: a.status === 'submitted' ? 1 : a.status === 'review' ? Number(a.data?.stage_index ?? 0) + 2 : a.status === 'completed' ? stageNames.length + 1 : 0,
      stage_total: stageNames.length,
      waiting_on,
      last_activity: at,
      days_waiting: at && ['submitted', 'review'].includes(a.status ?? '') ? Math.floor((Date.now() - new Date(at).getTime()) / 86400000) : null,
    }
  })
}

/** HR moves an appraisal that is stuck at a later stage on to the next stage (the reason goes to the trail) */
export const appraisalForceAdvanceUseCase = async (appraisalId: number, comment: string, actorId: number, transaction: Transaction) => {
  const appraisal = await performanceAppraisalData.pfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !appraisal.employee_id || !appraisal.cycle_id) throw notFoundError('Appraisal', appraisalId)
  if (appraisal.status !== 'review') throw conflictError('Only an appraisal at a workflow stage can be moved on', 'The line manager has to complete the ratings first.')
  const [cycle, rules] = await Promise.all([performanceAppraisalData.pfCycle.findByPk(appraisal.cycle_id, { transaction }), loadRules(transaction)])
  const index = Number(appraisal.data?.stage_index ?? -1)
  appraisal.data = { ...(appraisal.data ?? {}), ...addTrail(appraisal, { stage: String(appraisal.data?.stage ?? ''), action: 'moved on by HR', by: actorId, comment: comment.trim() }) }
  await advance(appraisal, cycle, rules, index + 1, actorId, transaction)
  await appraisal.save({ transaction })
  return appraisalView(appraisal)
}

/** HR sends an appraisal back to the employee (also a completed one: its review goes back to In progress) */
export const appraisalReopenUseCase = async (appraisalId: number, comment: string, actorId: number, transaction: Transaction) => {
  const appraisal = await performanceAppraisalData.pfAppraisal.findByPk(appraisalId, { transaction })
  if (!appraisal || !appraisal.employee_id) throw notFoundError('Appraisal', appraisalId)
  if (!['submitted', 'review', 'completed'].includes(appraisal.status ?? '')) throw conflictError('This appraisal is already with the employee')
  if (appraisal.status === 'completed') {
    const review = await performanceAppraisalData.pfReview.findOne({ where: { cycle_id: appraisal.cycle_id, employee_id: appraisal.employee_id, status: 'Completed' }, transaction })
    if (review) {
      review.status = 'In progress'
      review.data = { ...(review.data ?? {}), score: null }
      await review.save({ transaction })
    }
  }
  // a completed appraisal keeps its result (score, calibration, attestation) as an earlier round before it goes back to the employee
  const rest = appraisal.status === 'completed' ? reassessmentData((appraisal.data ?? {}) as Record<string, unknown>, actorId, comment.trim()) : omit((appraisal.data ?? {}) as Record<string, unknown>, ['completed_at'])
  appraisal.status = 'returned'
  appraisal.data = { ...rest, stage: null, ...addTrail(appraisal, { stage: 'HR', action: 'reopened and sent back to the employee', by: actorId, comment: comment.trim() }) }
  appraisal.updated_by = actorId
  await appraisal.save({ transaction })
  return appraisalView(appraisal)
}
