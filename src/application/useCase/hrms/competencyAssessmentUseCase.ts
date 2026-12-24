import { col, fn, Op, Transaction } from 'sequelize'
import type { CpAssessment } from '@/infrastructure/orm/sqlize/models/CpAssessment'
import type { CpAssessmentItem } from '@/infrastructure/orm/sqlize/models/CpAssessmentItem'
import { mySqlCompetencyAssessmentDataRepository as competencyAssessmentData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlCompetencyAssessmentDataRepository'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { employeeRoleOf, getSettings, itemFinal, logBulk, overallScore, roleCompetenciesOf, TSettings } from './competencyShared'

/* Competency > Reviews (assessments and review requests), Employee Analysis and Gap Analysis */

/** today in Kenya (UTC+3) as YYYY-MM-DD */
const today = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10)

type TItemInput = { competency_id: number; expected_level?: number | null }

/** Adds the assessment with one item per competency; expected levels come from the employee's role set-up */
const createAssessment = async (
  input: { employee_id: number; due_date: string; note?: string | null; competencies: TItemInput[]; review_request_id?: number | null },
  settings: TSettings,
  actorId: number,
  transaction: Transaction,
) => {
  const weights = new Map((await competencyAssessmentData.cpCompetency.findAll({ where: { id: { [Op.in]: input.competencies.map((c) => c.competency_id) } }, attributes: ['id', 'weight'], transaction })).map((c) => [c.id, c.weight]))
  const assessment = await competencyAssessmentData.cpAssessment.create(
    { employee_id: input.employee_id, due_date: input.due_date, note: input.note?.trim() || null, review_request_id: input.review_request_id ?? null, status: 'pending', created_by: actorId },
    { transaction },
  )
  await competencyAssessmentData.cpAssessmentItem.bulkCreate(
    input.competencies.map((c) => ({
      assessment_id: assessment.id,
      competency_id: c.competency_id,
      expected_level: c.expected_level ?? null,
      weight: settings.weighted ? weights.get(c.competency_id) ?? null : null,
      created_by: actorId,
    })),
    { transaction },
  )
  return assessment
}

/** The employee's own role competencies as assessment items */
const roleItemsOf = async (employee: Employee, transaction?: Transaction): Promise<TItemInput[]> =>
  (await roleCompetenciesOf(employee.emp_department_id, employee.job_role_id, transaction)).map((r) => ({ competency_id: r.competency.id, expected_level: r.setup.proficiency_level }))

export const assessmentStartUseCase = async (input: { employee_ids: number[]; due_date: string; note?: string | null; competency_ids?: number[] }, actorId: number, transaction: Transaction) => {
  if (input.due_date < today()) throw badRequestError('Choose a date that is today or later')
  const [settings, employees, open] = await Promise.all([
    getSettings(transaction),
    competencyAssessmentData.employee.findAll({ where: { id: { [Op.in]: input.employee_ids }, is_active: 1 }, attributes: ['id', 'employee_name', 'emp_department_id', 'job_role_id'], transaction }),
    competencyAssessmentData.cpAssessment.findAll({ where: { employee_id: { [Op.in]: input.employee_ids }, status: 'pending' }, attributes: ['employee_id'], transaction }),
  ])
  const openIds = new Set(open.map((o) => o.employee_id))
  const chosen = input.competency_ids?.length
    ? (await competencyAssessmentData.cpCompetency.findAll({ where: { id: { [Op.in]: input.competency_ids }, is_active: 1 }, attributes: ['id'], transaction })).map((c) => ({ competency_id: c.id }))
    : null
  if (input.competency_ids?.length && chosen && chosen.length !== new Set(input.competency_ids).size) throw badRequestError('Some of the chosen competencies are not active')
  const skipped: { employee_id: number; name: string; reason: string }[] = []
  let started = 0
  for (const id of input.employee_ids) {
    const employee = employees.find((e) => e.id === id)
    if (!employee) {
      skipped.push({ employee_id: id, name: String(id), reason: 'Not an active employee' })
      continue
    }
    if (openIds.has(id)) {
      skipped.push({ employee_id: id, name: employee.employee_name, reason: 'Already has an open assessment' })
      continue
    }
    const competencies = chosen ?? (await roleItemsOf(employee, transaction))
    if (!competencies.length) {
      skipped.push({ employee_id: id, name: employee.employee_name, reason: 'No competencies are set up for this job role' })
      continue
    }
    await createAssessment({ employee_id: id, due_date: input.due_date, note: input.note, competencies }, settings, actorId, transaction)
    started += 1
  }
  if (input.employee_ids.length > 1 && started) await logBulk('Started assessments', started, actorId, transaction)
  if (!started) throw badRequestError(skipped[0]?.reason ?? 'No assessment was started', skipped.map((s) => `${s.name}: ${s.reason}`).join('; '))
  return { started, skipped }
}

/* ---------------------------------- read ------------------------------------ */

type TItemRow = {
  id: number
  competency_id: number
  name: string
  category: string | null
  expected_level: number | null
  weight: number | null
  employee_rating: number | null
  employee_comment: string | null
  manager_rating: number | null
  manager_comment: string | null
  final_score: number | null
}

const num = (value: unknown) => (value === null || value === undefined ? null : Number(value))

/** Assessments with their items, competency names and the people involved */
export const assessmentViews = async (assessments: CpAssessment[]) => {
  const items = assessments.length ? await competencyAssessmentData.cpAssessmentItem.findAll({ where: { assessment_id: { [Op.in]: assessments.map((a) => a.id) } }, order: [['id', 'ASC']] }) : []
  const competencyIds = [...new Set(items.map((i) => i.competency_id))]
  const competencies = competencyIds.length ? await competencyAssessmentData.cpCompetency.findAll({ where: { id: { [Op.in]: competencyIds } }, attributes: ['id', 'name', 'category_id'] }) : []
  const categoryIds = [...new Set(competencies.map((c) => c.category_id))]
  const [categories, people] = await Promise.all([
    categoryIds.length ? competencyAssessmentData.cpCategory.findAll({ where: { id: { [Op.in]: categoryIds } }, attributes: ['id', 'title'] }) : [],
    peopleByIds([...assessments.flatMap((a) => [a.created_by, a.completed_by]), ...items.map((i) => i.rated_by)]),
  ])
  const category = new Map(categories.map((c) => [c.id, c.title]))
  const competency = new Map(competencies.map((c) => [c.id, c]))
  return assessments.map((a) => ({
    id: a.id,
    employee_id: a.employee_id,
    due_date: a.due_date,
    note: a.note ?? null,
    status: a.status,
    final_score: num(a.final_score),
    started_at: a.created_at,
    started_by: people.get(a.created_by)?.employee_name ?? null,
    completed_at: a.completed_at ?? null,
    completed_by: people.get(a.completed_by ?? 0)?.employee_name ?? null,
    items: items
      .filter((i) => i.assessment_id === a.id)
      .map(
        (i): TItemRow => ({
          id: i.id,
          competency_id: i.competency_id,
          name: competency.get(i.competency_id)?.name ?? '-',
          category: category.get(competency.get(i.competency_id)?.category_id ?? 0) ?? null,
          expected_level: i.expected_level ?? null,
          weight: num(i.weight),
          employee_rating: i.employee_rating ?? null,
          employee_comment: i.employee_comment ?? null,
          manager_rating: i.manager_rating ?? null,
          manager_comment: i.manager_comment ?? null,
          final_score: num(i.final_score),
        }),
      ),
  }))
}

/** For the Reviews list: open assessments and the last result of each employee on the page */
export const assessmentSummaryUseCase = async (employeeIds: number[]) => {
  if (!employeeIds.length) return {}
  const [open, last] = await Promise.all([
    competencyAssessmentData.cpAssessment.findAll({ where: { employee_id: { [Op.in]: employeeIds }, status: 'pending' }, attributes: ['employee_id', [fn('COUNT', col('id')), 'total']], group: ['employee_id'], raw: true }),
    competencyAssessmentData.cpAssessment.findAll({ where: { employee_id: { [Op.in]: employeeIds }, status: 'completed' }, attributes: ['employee_id', [fn('MAX', col('completed_at')), 'last_at']], group: ['employee_id'], raw: true }),
  ])
  const summary: Record<number, { open: number; last_assessed_at: string | null }> = {}
  for (const id of employeeIds) summary[id] = { open: 0, last_assessed_at: null }
  for (const o of open as unknown as { employee_id: number; total: number }[]) summary[o.employee_id] = { open: Number(o.total), last_assessed_at: summary[o.employee_id]?.last_assessed_at ?? null }
  for (const l of last as unknown as { employee_id: number; last_at: string | null }[]) summary[l.employee_id] = { open: summary[l.employee_id]?.open ?? 0, last_assessed_at: l.last_at }
  return summary
}

export const employeeAssessmentsUseCase = async (employeeId: number) => {
  const employee = await employeeRoleOf(employeeId)
  if (!employee) throw notFoundError('Employee', employeeId)
  const [role, assessments] = await Promise.all([
    roleCompetenciesOf(employee.emp_department_id, employee.job_role_id),
    competencyAssessmentData.cpAssessment.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], limit: 50 }),
  ])
  const categoryIds = [...new Set(role.map((r) => r.competency.category_id))]
  const categories = categoryIds.length ? await competencyAssessmentData.cpCategory.findAll({ where: { id: { [Op.in]: categoryIds } }, attributes: ['id', 'title'] }) : []
  const category = new Map(categories.map((c) => [c.id, c.title]))
  return {
    employee: { id: employee.id, employee_name: employee.employee_name },
    role_competencies: role.map((r) => ({
      competency_id: r.competency.id,
      name: r.competency.name,
      category: category.get(r.competency.category_id) ?? null,
      proficiency_level: r.setup.proficiency_level,
      severity: r.setup.severity,
    })),
    assessments: await assessmentViews(assessments),
  }
}

export const assessmentGetUseCase = async (id: number) => {
  const row = await competencyAssessmentData.cpAssessment.findByPk(id)
  if (!row) throw notFoundError('Assessment', id)
  return (await assessmentViews([row]))[0]
}

/* --------------------------------- ratings ---------------------------------- */

type TRating = { competency_id: number; rating: number; comment?: string | null }

/** Line manager = the employee's direct supervisor (the supervisor field of the employee record) */
const isSupervisorOf = async (managerId: number, employeeId: number, transaction?: Transaction) => {
  const employee = await competencyAssessmentData.employee.findByPk(employeeId, { attributes: ['id', 'emp_direct_supervisor_name_id'], transaction })
  return Boolean(employee && employee.emp_direct_supervisor_name_id === managerId)
}

type TRater = 'hr' | 'supervisor' | 'employee'

/**
 * Ratings (1 to 5). `supervisor`: the direct supervisor rates as the line manager; `hr`: an HRMS admin does it
 * for any employee; `employee`: the employee rates themself.
 */
export const assessmentRateUseCase = async (id: number, items: TRating[], by: TRater, actorId: number, transaction: Transaction) => {
  const assessment = await competencyAssessmentData.cpAssessment.findByPk(id, { transaction })
  if (!assessment) throw notFoundError('Assessment', id)
  if (assessment.status !== 'pending') throw conflictError('This assessment is no longer open')
  if (by === 'employee' && assessment.employee_id !== actorId) throw notFoundError('Assessment', id)
  if (by !== 'employee' && assessment.employee_id === actorId) throw badRequestError("You can't rate your own assessment as the line manager")
  if (by === 'supervisor' && !(await isSupervisorOf(actorId, assessment.employee_id, transaction))) throw notFoundError('Assessment', id)
  const rows = await competencyAssessmentData.cpAssessmentItem.findAll({ where: { assessment_id: id }, transaction })
  for (const input of items) {
    const row = rows.find((r) => r.competency_id === input.competency_id)
    if (!row) throw badRequestError('A competency in the list is not part of this assessment')
    const comment = input.comment?.trim() || null
    await row.update(
      by !== 'employee' ? { manager_rating: input.rating, manager_comment: comment, rated_by: actorId, updated_by: actorId } : { employee_rating: input.rating, employee_comment: comment, updated_by: actorId },
      { transaction },
    )
  }
  return { id, rated: items.length }
}

export const assessmentCompleteUseCase = async (id: number, actorId: number, transaction: Transaction, as: 'hr' | 'supervisor' = 'hr') => {
  const assessment = await competencyAssessmentData.cpAssessment.findByPk(id, { transaction })
  if (!assessment) throw notFoundError('Assessment', id)
  if (as === 'supervisor' && !(await isSupervisorOf(actorId, assessment.employee_id, transaction))) throw notFoundError('Assessment', id)
  if (assessment.status !== 'pending') throw conflictError('This assessment is no longer open')
  const [settings, items] = await Promise.all([getSettings(transaction), competencyAssessmentData.cpAssessmentItem.findAll({ where: { assessment_id: id }, transaction })])
  const missing = items.filter((i) => i.manager_rating === null || i.manager_rating === undefined).length
  if (missing) throw badRequestError(`${missing} competenc${missing === 1 ? 'y has' : 'ies have'} no line manager rating yet`)
  const finals = items.map((i) => ({ item: i, final_score: itemFinal(i.manager_rating, i.employee_rating, settings) }))
  for (const f of finals) await f.item.update({ final_score: f.final_score, updated_by: actorId }, { transaction })
  const score = overallScore(finals.map((f) => ({ final_score: f.final_score, weight: num(f.item.weight) })), settings)
  await assessment.update({ status: 'completed', final_score: score, completed_at: new Date(), completed_by: actorId, updated_by: actorId }, { transaction })
  return { id, final_score: score }
}

export const assessmentCancelUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const assessment = await competencyAssessmentData.cpAssessment.findByPk(id, { transaction })
  if (!assessment) throw notFoundError('Assessment', id)
  if (assessment.status !== 'pending') throw conflictError('Only an open assessment can be cancelled')
  await assessment.update({ status: 'cancelled', updated_by: actorId }, { transaction })
  return { id }
}

/** Self Service > My team: assessments of the employees who report directly to the signed-in employee */
export const teamAssessmentsUseCase = async (managerId: number) => {
  const reports = await competencyAssessmentData.employee.findAll({ where: { emp_direct_supervisor_name_id: managerId, is_active: 1 }, attributes: ['id'] })
  const ids = reports.map((r) => r.id)
  if (!ids.length) return { team_count: 0, assessments: [] }
  const assessments = await competencyAssessmentData.cpAssessment.findAll({ where: { employee_id: { [Op.in]: ids }, status: { [Op.in]: ['pending', 'completed'] } }, order: [['id', 'DESC']], limit: 100 })
  const [views, people] = await Promise.all([assessmentViews(assessments), peopleByIds(ids)])
  return { team_count: ids.length, assessments: views.map((v) => ({ ...v, employee: people.get(v.employee_id) ?? null })) }
}

/* ----------------------------- review requests ------------------------------- */

export const reviewRequestListUseCase = async (filter: { page: number; pageSize: number; status?: string }) => {
  const where = filter.status ? { status: filter.status } : {}
  const { rows, count } = await competencyAssessmentData.cpReviewRequest.findAndCountAll({ where, order: [['id', 'DESC']], limit: filter.pageSize, offset: (filter.page - 1) * filter.pageSize })
  const items = rows.length ? await competencyAssessmentData.cpReviewRequestItem.findAll({ where: { request_id: { [Op.in]: rows.map((r) => r.id) } } }) : []
  const competencyIds = [...new Set(items.map((i) => i.competency_id))]
  const [competencies, people] = await Promise.all([
    competencyIds.length ? competencyAssessmentData.cpCompetency.findAll({ where: { id: { [Op.in]: competencyIds } }, attributes: ['id', 'name'] }) : [],
    peopleByIds(rows.flatMap((r) => [r.employee_id, r.decided_by])),
  ])
  const name = new Map(competencies.map((c) => [c.id, c.name]))
  return {
    count,
    rows: rows.map((r) => ({
      id: r.id,
      employee: people.get(r.employee_id) ?? null,
      competencies: items.filter((i) => i.request_id === r.id).map((i) => name.get(i.competency_id) ?? '-'),
      note: r.note ?? null,
      status: r.status,
      requested_at: r.created_at,
      decided_by: people.get(r.decided_by ?? 0)?.employee_name ?? null,
      decided_at: r.decided_at ?? null,
      decision_note: r.decision_note ?? null,
      assessment_id: r.assessment_id ?? null,
    })),
  }
}

export const reviewRequestDecisionUseCase = async (id: number, input: { action: 'approve' | 'decline'; due_date?: string; note?: string | null }, actorId: number, transaction: Transaction) => {
  const request = await competencyAssessmentData.cpReviewRequest.findByPk(id, { transaction })
  if (!request) throw notFoundError('Review request', id)
  if (request.status !== 'pending') throw conflictError('This request has already been answered')
  const note = input.note?.trim() || null
  if (input.action === 'decline') {
    await request.update({ status: 'declined', decided_by: actorId, decided_at: new Date(), decision_note: note, updated_by: actorId }, { transaction })
    return { id, status: 'declined' }
  }
  if (!input.due_date) throw badRequestError('Choose the date the review must be completed by')
  if (input.due_date < today()) throw badRequestError('Choose a date that is today or later')
  if (await competencyAssessmentData.cpAssessment.count({ where: { employee_id: request.employee_id, status: 'pending' }, transaction })) throw conflictError('This employee already has an open assessment')
  const [settings, employee, requested] = await Promise.all([getSettings(transaction), employeeRoleOf(request.employee_id, transaction), competencyAssessmentData.cpReviewRequestItem.findAll({ where: { request_id: id }, transaction })])
  const role = employee ? await roleCompetenciesOf(employee.emp_department_id, employee.job_role_id, transaction) : []
  const level = new Map(role.map((r) => [r.competency.id, r.setup.proficiency_level]))
  const assessment = await createAssessment(
    { employee_id: request.employee_id, due_date: input.due_date, note: request.note, review_request_id: id, competencies: requested.map((r) => ({ competency_id: r.competency_id, expected_level: level.get(r.competency_id) ?? null })) },
    settings,
    actorId,
    transaction,
  )
  await request.update({ status: 'reviewed', decided_by: actorId, decided_at: new Date(), decision_note: note, assessment_id: assessment.id, updated_by: actorId }, { transaction })
  return { id, status: 'reviewed', assessment_id: assessment.id }
}

/* ------------------------------- analysis ----------------------------------- */

type TScore = { employee_id: number; competency_id: number; score: number; expected_level: number | null; assessed_at: Date | null; rated_by: number | null }

/** Latest final score of every competency of the employees (from their completed assessments) */
const latestScores = async (employeeIds: number[], competencyId?: number): Promise<TScore[]> => {
  if (!employeeIds.length) return []
  const assessments = await competencyAssessmentData.cpAssessment.findAll({
    where: { employee_id: { [Op.in]: employeeIds }, status: 'completed' },
    order: [['completed_at', 'DESC'], ['id', 'DESC']],
    attributes: ['id', 'employee_id', 'completed_at'],
  })
  if (!assessments.length) return []
  const items = await competencyAssessmentData.cpAssessmentItem.findAll({ where: { assessment_id: { [Op.in]: assessments.map((a) => a.id) }, final_score: { [Op.ne]: null }, ...(competencyId ? { competency_id: competencyId } : {}) } })
  const rank = new Map(assessments.map((a, index) => [a.id, index]))
  const owner = new Map(assessments.map((a) => [a.id, a]))
  const best = new Map<string, CpAssessmentItem>()
  for (const item of items) {
    const key = `${owner.get(item.assessment_id)?.employee_id}:${item.competency_id}`
    const current = best.get(key)
    if (!current || (rank.get(item.assessment_id) ?? 0) < (rank.get(current.assessment_id) ?? 0)) best.set(key, item)
  }
  return [...best.values()].map((i) => ({
    employee_id: owner.get(i.assessment_id)?.employee_id ?? 0,
    competency_id: i.competency_id,
    score: Number(i.final_score),
    expected_level: i.expected_level ?? null,
    assessed_at: owner.get(i.assessment_id)?.completed_at ?? null,
    rated_by: i.rated_by ?? null,
  }))
}

export { latestScores }

export const employeeAnalysisUseCase = async (employeeIds: number[]) => {
  const [settings, people, scores, open] = await Promise.all([getSettings(), peopleByIds(employeeIds), latestScores(employeeIds), assessmentSummaryUseCase(employeeIds)])
  const competencies = scores.length ? await competencyAssessmentData.cpCompetency.findAll({ where: { id: { [Op.in]: [...new Set(scores.map((s) => s.competency_id))] } }, attributes: ['id', 'name'] }) : []
  const name = new Map(competencies.map((c) => [c.id, c.name]))
  return employeeIds.map((id) => {
    const mine = scores.filter((s) => s.employee_id === id)
    const average = mine.length ? Number((mine.reduce((sum, s) => sum + s.score, 0) / mine.length).toFixed(settings.decimals)) : null
    return {
      employee: people.get(id) ?? null,
      employee_id: id,
      open_assessments: open[id]?.open ?? 0,
      last_assessed_at: open[id]?.last_assessed_at ?? null,
      average_score: average,
      competencies: mine.map((s) => ({ competency_id: s.competency_id, name: name.get(s.competency_id) ?? '-', score: s.score, expected_level: s.expected_level })).sort((a, b) => a.name.localeCompare(b.name)),
    }
  })
}

/** Expected level against the latest score of one competency, for every employee whose role needs it */
export const gapAnalysisUseCase = async (competencyId: number) => {
  const competency = await competencyAssessmentData.cpCompetency.findByPk(competencyId)
  if (!competency) throw notFoundError('Competency', competencyId)
  const settings = await getSettings()
  const [category, setups] = await Promise.all([competencyAssessmentData.cpCategory.findByPk(competency.category_id, { attributes: ['id', 'title'] }), competencyAssessmentData.cpRoleCompetency.findAll({ where: { competency_id: competencyId } })])
  const employees = setups.length
    ? await competencyAssessmentData.employee.findAll({
        where: { is_active: 1, [Op.or]: setups.map((s) => ({ emp_department_id: s.department_id, job_role_id: s.job_role_id })) },
        attributes: ['id', 'emp_department_id', 'job_role_id'],
        limit: 2000,
      })
    : []
  const [scores, people] = await Promise.all([latestScores(employees.map((e) => e.id), competencyId), peopleByIds(employees.map((e) => e.id))])
  const rows = employees.map((e) => {
    const expected = setups.find((s) => s.department_id === e.emp_department_id && s.job_role_id === e.job_role_id)?.proficiency_level ?? null
    const scored = scores.find((s) => s.employee_id === e.id)
    return {
      employee: people.get(e.id) ?? null,
      expected_level: expected,
      score: scored?.score ?? null,
      gap: expected !== null && scored ? Number((expected - scored.score).toFixed(settings.decimals)) : null,
      assessed_at: scored?.assessed_at ?? null,
    }
  })
  const assessed = rows.filter((r) => r.gap !== null)
  return {
    competency: { id: competency.id, name: competency.name, description: competency.description ?? null, category: category?.title ?? null },
    summary: {
      employees: rows.length,
      assessed: assessed.length,
      below: assessed.filter((r) => (r.gap ?? 0) > 0).length,
      meeting: assessed.filter((r) => (r.gap ?? 0) <= 0).length,
      average_gap: assessed.length ? Number((assessed.reduce((sum, r) => sum + (r.gap ?? 0), 0) / assessed.length).toFixed(settings.decimals)) : null,
    },
    rows: rows.sort((a, b) => (b.gap ?? -99) - (a.gap ?? -99)),
  }
}

/* ----------------------------- saved analyses -------------------------------- */

export const savedAnalysisListUseCase = async () => {
  const rows = await competencyAssessmentData.cpSavedAnalysis.findAll({ order: [['id', 'DESC']], limit: 200 })
  const people = await peopleByIds(rows.map((r) => r.created_by))
  return rows.map((r) => ({ id: r.id, title: r.title, employee_ids: r.employee_ids, saved_by: people.get(r.created_by)?.employee_name ?? null, created_at: r.created_at }))
}

export const savedAnalysisSaveUseCase = async (input: { title: string; employee_ids: number[] }, actorId: number, transaction: Transaction) => {
  const title = input.title.trim()
  const same = await competencyAssessmentData.cpSavedAnalysis.findOne({ where: { title }, transaction })
  if (same) return same.update({ employee_ids: input.employee_ids, updated_by: actorId }, { transaction })
  return competencyAssessmentData.cpSavedAnalysis.create({ title, employee_ids: input.employee_ids, created_by: actorId }, { transaction })
}

export const savedAnalysisDeleteUseCase = async (id: number, transaction: Transaction) => {
  const row = await competencyAssessmentData.cpSavedAnalysis.findByPk(id, { transaction })
  if (!row) throw notFoundError('Analysis', id)
  await row.destroy({ transaction })
  return { id }
}
