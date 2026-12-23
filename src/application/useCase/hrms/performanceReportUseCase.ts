import { mySqlPerformanceReportDataRepository as performanceReportData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceReportDataRepository'
import type { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import { peopleByIds } from './disciplinaryShared'
import { notFoundError } from './employeeCommon'
import { isRestricted, matchEmployees, normaliseParticipants } from './performanceParticipants'

/*
 * Performance reports and analytics of one appraisal cycle, from the appraisals themselves: every employee with
 * active objectives (or a sent appraisal) with where the appraisal is, the ratings, the final score and its
 * rating tag, plus the totals for the Analytics page.
 */

type TBody = Record<string, unknown>
type TTrail = { stage?: string; action?: string; at?: string }
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))
const round = (v: number, digits = 1) => Number(v.toFixed(digits))

/** the rating tag of a score (Appraisal cycle > Rating tags), or null when the cycle has none */
export const ratingTag = (cycle: TBody, score: number | null) => {
  const tags = ((cycle.rating_tags as { upper_limit: number; tag: string }[] | undefined) ?? []).slice().sort((a, b) => a.upper_limit - b.upper_limit)
  if (!cycle.rating_tags_enabled || !tags.length || score === null) return null
  return (tags.find((t) => score <= t.upper_limit) ?? tags[tags.length - 1])?.tag || null
}

const weightedAverage = (objectives: PfMyObjective[], key: 'self_rating' | 'manager_rating') => {
  const rated = objectives.filter((o) => num(o.data?.[key]))
  if (!rated.length) return null
  const weight = rated.reduce((s, o) => s + Number(o.data?.weight ?? 0), 0)
  return round(weight > 0 ? rated.reduce((s, o) => s + Number(o.data?.weight ?? 0) * Number(o.data?.[key]), 0) / weight : rated.reduce((s, o) => s + Number(o.data?.[key]), 0) / rated.length, 2)
}

export const appraisalReportUseCase = async (cycleId: number) => {
  const cycle = await performanceReportData.pfCycle.findByPk(cycleId)
  if (!cycle) throw notFoundError('Appraisal cycle', cycleId)
  const cycleData = (cycle.data ?? {}) as TBody
  const max = Number(cycleData.max_score_limit ?? 100)
  const [appraisals, objectives] = await Promise.all([
    performanceReportData.pfAppraisal.findAll({ where: { cycle_id: cycleId }, limit: 5000 }),
    performanceReportData.pfMyObjective.findAll({ where: { cycle_id: cycleId, status: 'active' }, limit: 20000 }),
  ])
  // a cycle for chosen people lists all of them (also those who have not started); a cycle for everyone lists who has acted
  const participants = normaliseParticipants(cycleData.participants)
  const eligible = isRestricted(participants) || cycle.organization_id ? (await matchEmployees(participants, undefined, cycle.organization_id)).map((e) => e.id) : []
  const employeeIds = [...new Set([...eligible, ...appraisals.map((a) => a.employee_id), ...objectives.map((o) => o.employee_id)].filter(Boolean))] as number[]
  const reviewerIds = appraisals.flatMap((a) => [a.data?.reviewer_id, a.data?.lm_id]).map(num).filter(Boolean) as number[]
  const people = await peopleByIds([...employeeIds, ...reviewerIds])

  const rows = employeeIds.map((employeeId) => {
    const a = appraisals.find((x) => x.employee_id === employeeId)
    const mine = objectives.filter((o) => o.employee_id === employeeId)
    const p = people.get(employeeId)
    const score = a?.status === 'completed' ? num(a.data?.final_score) : null
    const trail = ((a?.data?.trail as TTrail[] | undefined) ?? [])
    const last = trail.length ? trail[trail.length - 1]!.at : ((a?.data?.submitted_at as string | undefined) ?? null)
    const reviewerId = num(a?.data?.reviewer_id)
    return {
      employee_id: employeeId,
      name: p?.employee_name ?? '',
      code: p?.code ?? '',
      department: p?.department ?? '',
      objectives: mine.length,
      status: a?.status ?? 'not_sent',
      stage: a?.status === 'review' ? String(a.data?.stage ?? '') : a?.status === 'submitted' ? 'Line Manager' : '',
      self_rating: weightedAverage(mine, 'self_rating'),
      manager_rating: weightedAverage(mine, 'manager_rating'),
      score,
      rating_tag: ratingTag(cycleData, score),
      potential: num(a?.data?.potential_rating),
      rerouted_to: reviewerId ? (people.get(reviewerId)?.employee_name ?? `#${reviewerId}`) : '',
      submitted_at: (a?.data?.submitted_at as string | undefined) ?? null,
      completed_at: (a?.data?.completed_at as string | undefined) ?? null,
      days_waiting: last && ['submitted', 'review'].includes(a?.status ?? '') ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : null,
    }
  }).sort((x, y) => x.name.localeCompare(y.name))

  const countBy = (list: string[]) => list.reduce<Record<string, number>>((acc, k) => ({ ...acc, [k]: (acc[k] ?? 0) + 1 }), {})
  const completed = rows.filter((r) => r.status === 'completed')
  const scored = completed.filter((r) => r.score !== null)
  const departments = [...new Set(rows.map((r) => r.department || 'Not set'))].map((name) => {
    const inDept = rows.filter((r) => (r.department || 'Not set') === name)
    const done = inDept.filter((r) => r.score !== null)
    return { name, employees: inDept.length, completed: inDept.filter((r) => r.status === 'completed').length, average_score: done.length ? round(done.reduce((s, r) => s + (r.score ?? 0), 0) / done.length) : null }
  })
  return {
    cycle_id: String(cycleId),
    max_score: max,
    rows,
    summary: {
      employees: rows.length,
      by_status: countBy(rows.map((r) => r.status)),
      completed: completed.length,
      completion_rate: rows.length ? Math.round((completed.length / rows.length) * 100) : 0,
      average_score: scored.length ? round(scored.reduce((s, r) => s + (r.score ?? 0), 0) / scored.length) : null,
      by_rating_tag: countBy(scored.map((r) => r.rating_tag ?? 'No tag')),
      by_department: departments.sort((x, y) => y.employees - x.employees),
      rerouted: rows.filter((r) => r.rerouted_to).length,
      waiting_over_7_days: rows.filter((r) => (r.days_waiting ?? 0) >= 7).length,
    },
  }
}
