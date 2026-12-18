import { Op, Transaction } from 'sequelize'
import { CpAssessment } from '@/infrastructure/orm/sqlize/models/CpAssessment'
import { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpReviewRequest } from '@/infrastructure/orm/sqlize/models/CpReviewRequest'
import { CpReviewRequestItem } from '@/infrastructure/orm/sqlize/models/CpReviewRequestItem'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, conflictError } from './employeeCommon'
import { assessmentViews, latestScores } from './competencyAssessmentUseCase'
import { employeeRoleOf, getSettings, roleCompetenciesOf } from './competencyShared'

/* Self Service > Skills & Growth: only ever the signed-in employee's own records */

/** Active competencies (in an active category) that can be requested for a review */
const requestableOf = async () => {
  const categories = await CpCategory.findAll({ where: { is_active: 1 }, attributes: ['id', 'title'] })
  const competencies = categories.length ? await CpCompetency.findAll({ where: { is_active: 1, category_id: { [Op.in]: categories.map((c) => c.id) } }, order: [['name', 'ASC']] }) : []
  const category = new Map(categories.map((c) => [c.id, c.title]))
  return competencies.map((c) => ({ id: c.id, name: c.name, category: category.get(c.category_id) ?? '-', description: c.description ?? null }))
}

export const myCompetencyUseCase = async (employeeId: number) => {
  const employee = await employeeRoleOf(employeeId)
  const [settings, role, scores, requests, assessments, requestable] = await Promise.all([
    getSettings(),
    roleCompetenciesOf(employee?.emp_department_id, employee?.job_role_id),
    latestScores([employeeId]),
    CpReviewRequest.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], limit: 100 }),
    CpAssessment.findAll({ where: { employee_id: employeeId, status: { [Op.in]: ['pending', 'completed'] } }, order: [['id', 'DESC']], limit: 100 }),
    requestableOf(),
  ])
  const scoredIds = scores.map((s) => s.competency_id)
  const requestItems = requests.length ? await CpReviewRequestItem.findAll({ where: { request_id: { [Op.in]: requests.map((r) => r.id) } } }) : []
  const extraIds = [...new Set([...requestItems.map((i) => i.competency_id), ...scoredIds])]
  const extra = extraIds.length ? await CpCompetency.findAll({ where: { id: { [Op.in]: extraIds } } }) : []
  const categoryIds = [...new Set([...role.map((r) => r.competency.category_id), ...extra.map((c) => c.category_id)])]
  const [categories, people, views] = await Promise.all([
    categoryIds.length ? CpCategory.findAll({ where: { id: { [Op.in]: categoryIds } }, attributes: ['id', 'title'] }) : [],
    peopleByIds([...requests.map((r) => r.decided_by), ...scores.map((s) => s.rated_by)]),
    assessmentViews(assessments),
  ])
  const category = new Map(categories.map((c) => [c.id, c.title]))
  const competency = new Map(extra.map((c) => [c.id, c]))
  const roleIds = new Set(role.map((r) => r.competency.id))
  return {
    settings,
    competencies: role.map((r) => ({
      id: r.competency.id,
      name: r.competency.name,
      category: category.get(r.competency.category_id) ?? '-',
      description: r.competency.description ?? null,
      level: r.setup.proficiency_level,
      severity: r.setup.severity,
    })),
    graded: scores
      .map((s) => ({
        id: s.competency_id,
        competency: competency.get(s.competency_id)?.name ?? '-',
        category: category.get(competency.get(s.competency_id)?.category_id ?? 0) ?? '-',
        score: s.score,
        expected_level: s.expected_level,
        in_role: roleIds.has(s.competency_id),
        graded_by: people.get(s.rated_by ?? 0)?.employee_name ?? null,
        graded_at: s.assessed_at,
      }))
      .sort((a, b) => a.competency.localeCompare(b.competency)),
    reviews: requests.map((r) => ({
      id: r.id,
      requested_at: r.created_at,
      competencies: requestItems.filter((i) => i.request_id === r.id).map((i) => competency.get(i.competency_id)?.name ?? '-'),
      reviewer: people.get(r.decided_by ?? 0)?.employee_name ?? null,
      status: r.status,
      decision_note: r.decision_note ?? null,
    })),
    assessments: views.filter((v) => v.status === 'completed'),
    open_assessments: views.filter((v) => v.status === 'pending'),
    requestable,
  }
}

export const myReviewRequestUseCase = async (input: { competency_ids: number[]; note?: string | null }, employeeId: number, transaction: Transaction) => {
  if (await CpReviewRequest.count({ where: { employee_id: employeeId, status: 'pending' }, transaction })) throw conflictError('You already have a review request waiting for HR')
  if (await CpAssessment.count({ where: { employee_id: employeeId, status: 'pending' }, transaction })) throw conflictError('You already have an assessment in progress')
  const allowed = new Set((await requestableOf()).map((c) => c.id))
  const ids = [...new Set(input.competency_ids)]
  if (!ids.length || ids.some((id) => !allowed.has(id))) throw badRequestError('Choose competencies that are open for review')
  const request = await CpReviewRequest.create({ employee_id: employeeId, note: input.note?.trim() || null, status: 'pending', created_by: employeeId }, { transaction })
  await CpReviewRequestItem.bulkCreate(ids.map((competency_id) => ({ request_id: request.id, competency_id, created_by: employeeId })), { transaction })
  return { id: request.id }
}
