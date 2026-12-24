import { literal, Op, Transaction } from 'sequelize'
import { mySqlPerformanceEvaluationDataRepository as performanceEvaluationData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceEvaluationDataRepository'
import type { PfEvaluation } from '@/infrastructure/orm/sqlize/models/PfEvaluation'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

/*
 * Performance: evaluations of others (peer and upward), reviews and appraisals handed to another reviewer,
 * and the 9 box matrix (appraisal score against the potential rating of the line manager).
 */

type TBody = Record<string, unknown>
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))
export const KINDS = ['peer', 'upward'] as const

/* ------------------------- peer and upward evaluations ------------------------- */

const evaluationViews = async (rows: PfEvaluation[]) => {
  const people = await peopleByIds(rows.flatMap((r) => [r.employee_id, num(r.data?.evaluator_id)]))
  const cycles = await performanceEvaluationData.pfCycle.findAll({ where: { id: { [Op.in]: [...new Set(rows.map((r) => r.cycle_id).filter(Boolean))] as number[] } }, attributes: ['id', 'data'] })
  const cycle = new Map(cycles.map((c) => [c.id, String((c.data as TBody)?.title ?? '')]))
  return rows.map((r) => {
    const subject = people.get(r.employee_id ?? 0)
    const evaluator = people.get(num(r.data?.evaluator_id) ?? 0)
    return {
      id: String(r.id),
      kind: String(r.data?.kind ?? ''),
      cycle_id: String(r.cycle_id ?? ''),
      cycle_title: cycle.get(r.cycle_id ?? 0) ?? '',
      status: r.status,
      employee: subject ? { id: subject.id, name: subject.employee_name, code: subject.code } : null,
      evaluator: evaluator ? { id: evaluator.id, name: evaluator.employee_name, code: evaluator.code } : null,
      rating: num(r.data?.rating),
      comment: String(r.data?.comment ?? ''),
      completed_at: (r.data?.completed_at as string | undefined) ?? null,
      created_at: r.created_at,
    }
  })
}

const createEvaluation = async (input: { cycle_id: number; kind: string; employee_id: number; evaluator_id: number }, actorId: number, transaction: Transaction) => {
  if (input.employee_id === input.evaluator_id) throw badRequestError('Choose someone else', 'Nobody can evaluate themselves.')
  if (!(await performanceEvaluationData.pfCycle.findByPk(input.cycle_id, { attributes: ['id'], transaction }))) throw notFoundError('Appraisal cycle', input.cycle_id)
  const found = await performanceEvaluationData.employee.count({ where: { id: { [Op.in]: [input.employee_id, input.evaluator_id] } }, transaction })
  if (found !== 2) throw notFoundError('Employee', input.evaluator_id)
  const open = await performanceEvaluationData.pfEvaluation.findAll({ where: { cycle_id: input.cycle_id, employee_id: input.employee_id }, transaction })
  if (open.some((e) => e.data?.kind === input.kind && num(e.data?.evaluator_id) === input.evaluator_id)) throw conflictError('Already requested', 'This colleague was already asked for this evaluation.')
  const row = await performanceEvaluationData.pfEvaluation.create({ cycle_id: input.cycle_id, employee_id: input.employee_id, status: 'pending', data: { kind: input.kind, evaluator_id: input.evaluator_id, requested_by: actorId }, created_by: actorId } as never, { transaction })
  return (await evaluationViews([row]))[0]
}

/** HR asks a colleague to evaluate someone (peer or upward) */
export const evaluationCreateUseCase = createEvaluation

/** a colleague nominates someone to evaluate them (peer evaluations only) */
export const myNominationUseCase = (input: { cycle_id: number; evaluator_id: number }, employeeId: number, transaction: Transaction) =>
  createEvaluation({ cycle_id: input.cycle_id, kind: 'peer', employee_id: employeeId, evaluator_id: input.evaluator_id }, employeeId, transaction)

export const evaluationListUseCase = async (cycleId?: number) => evaluationViews(await performanceEvaluationData.pfEvaluation.findAll({ where: cycleId ? { cycle_id: cycleId } : {}, order: [['id', 'DESC']], limit: 2000 }))

export const evaluationDeleteUseCase = async (id: number, transaction: Transaction) => {
  const row = await performanceEvaluationData.pfEvaluation.findByPk(id, { transaction })
  if (!row) throw notFoundError('Evaluation', id)
  await row.destroy({ transaction })
  return { id }
}

export const evaluationCompleteUseCase = async (id: number, input: { rating: number; comment?: string }, evaluatorId: number, transaction: Transaction) => {
  const row = await performanceEvaluationData.pfEvaluation.findByPk(id, { transaction })
  if (!row || num(row.data?.evaluator_id) !== evaluatorId) throw notFoundError('Evaluation', id)
  if (row.status !== 'pending') throw conflictError('This evaluation is already completed')
  row.status = 'completed'
  row.data = { ...(row.data ?? {}), rating: input.rating, comment: input.comment?.trim() ?? '', completed_at: new Date().toISOString() }
  row.updated_by = evaluatorId
  await row.save({ transaction })
  return (await evaluationViews([row]))[0]
}

/** Everything the signed-in employee was asked to do or has asked for */
export const myEvaluationsUseCase = async (employeeId: number) => {
  const [asked, nominated, rerouted, reviews] = await Promise.all([
    performanceEvaluationData.pfEvaluation.findAll({ where: literal(`JSON_EXTRACT(data, '$.evaluator_id') = ${Number(employeeId)}`), order: [['id', 'DESC']], limit: 500 }),
    performanceEvaluationData.pfEvaluation.findAll({ where: { employee_id: employeeId }, order: [['id', 'DESC']], limit: 200 }),
    performanceEvaluationData.pfAppraisal.findAll({ where: { [Op.and]: [literal(`JSON_EXTRACT(data, '$.reviewer_id') = ${Number(employeeId)}`), { status: 'submitted' }] }, limit: 200 }),
    performanceEvaluationData.pfReview.findAll({ where: { [Op.and]: [literal(`JSON_EXTRACT(data, '$.reviewer_id') = ${Number(employeeId)}`), { status: { [Op.ne]: 'Completed' } }] }, limit: 200 }),
  ])
  const [askedViews, nominatedViews] = await Promise.all([evaluationViews(asked), evaluationViews(nominated)])
  const people = await peopleByIds([...rerouted.map((a) => a.employee_id), ...reviews.map((r) => r.employee_id)])
  const cycles = await performanceEvaluationData.pfCycle.findAll({ where: { id: { [Op.in]: [...new Set([...rerouted, ...reviews].map((x) => x.cycle_id).filter(Boolean))] as number[] } }, attributes: ['id', 'data'] })
  const cycle = new Map(cycles.map((c) => [c.id, String((c.data as TBody)?.title ?? '')]))
  const who = (id: number | null) => {
    const p = people.get(id ?? 0)
    return p ? { id: p.id, name: p.employee_name, code: p.code } : null
  }
  return {
    peer: askedViews.filter((e) => e.kind === 'peer'),
    upward: askedViews.filter((e) => e.kind === 'upward'),
    nominations: nominatedViews.filter((e) => e.kind === 'peer'),
    appraisals: rerouted.map((a) => ({ id: String(a.id), cycle_id: String(a.cycle_id), cycle_title: cycle.get(a.cycle_id ?? 0) ?? '', employee: who(a.employee_id), submitted_at: (a.data?.submitted_at as string | undefined) ?? null })),
    reviews: reviews.map((r) => ({ id: String(r.id), cycle_id: String(r.cycle_id), cycle_title: cycle.get(r.cycle_id ?? 0) ?? '', period: String(r.data?.period ?? ''), employee: who(r.employee_id), status: r.status })),
  }
}

/* ------------------------------ handed-over reviews ----------------------------- */

export const reviewTaskCompleteUseCase = async (id: number, score: number, reviewerId: number, transaction: Transaction) => {
  const review = await performanceEvaluationData.pfReview.findByPk(id, { transaction })
  if (!review || num(review.data?.reviewer_id) !== reviewerId) throw notFoundError('Review', id)
  if (review.status === 'Completed') throw conflictError('This review is already completed')
  const cycle = review.cycle_id ? await performanceEvaluationData.pfCycle.findByPk(review.cycle_id, { attributes: ['data'], transaction }) : null
  const max = Number((cycle?.data as TBody | undefined)?.max_score_limit ?? 100)
  if (score > max) throw badRequestError('Score too high', `The score cannot be above ${max}.`)
  review.status = 'Completed'
  review.data = { ...(review.data ?? {}), score }
  review.updated_by = reviewerId
  await review.save({ transaction })
  return { id: String(review.id), score }
}

/* ---------------------------------- 9 box ------------------------------------ */

/** Performance band from the appraisal score (share of the cycle maximum), potential band from the 1 to 5 rating */
const perfBand = (percent: number) => (percent < 50 ? 0 : percent < 80 ? 1 : 2)
const potentialRow = (rating: number) => (rating >= 4 ? 0 : rating === 3 ? 1 : 2)

export const nineBoxUseCase = async (cycleId: number) => {
  const [cycle, appraisals] = await Promise.all([performanceEvaluationData.pfCycle.findByPk(cycleId), performanceEvaluationData.pfAppraisal.findAll({ where: { cycle_id: cycleId, status: 'completed' } })])
  if (!cycle) throw notFoundError('Appraisal cycle', cycleId)
  const max = Number((cycle.data as TBody)?.max_score_limit ?? 100)
  const people = await peopleByIds(appraisals.map((a) => a.employee_id))
  const cells: { row: number; col: number; employees: unknown[] }[] = Array.from({ length: 9 }, (_, i) => ({ row: Math.floor(i / 3), col: i % 3, employees: [] }))
  const unplaced: unknown[] = []
  appraisals.forEach((a) => {
    const p = people.get(a.employee_id ?? 0)
    const score = num(a.data?.final_score)
    const potential = num(a.data?.potential_rating)
    const entry = { id: p?.id ?? a.employee_id, name: p?.employee_name ?? '', code: p?.code ?? '', score, potential }
    if (score === null || potential === null) return void unplaced.push(entry)
    cells[potentialRow(potential) * 3 + perfBand((score / max) * 100)]!.employees.push(entry)
  })
  return { cells, unplaced, max }
}
