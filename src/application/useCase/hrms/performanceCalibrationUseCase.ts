import { Transaction } from 'sequelize'
import type { PfAppraisal } from '@/infrastructure/orm/sqlize/models/PfAppraisal'
import type { TMySqlPerformanceCalibrationRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceCalibrationRepoPort'
import type { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { peopleByIds } from './disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { loadRules } from './performanceRules'
import { employeeOrganizationId } from './performanceOrganization'
import { sendHrNotification } from './hrNotificationUseCase'

/*
 * B302 Calibration, moderation and attestation. Everything lives in the `data` of the appraisal, and nothing is ever
 * overwritten without a copy:
 *   data.calibration = { original_score, history: [{ at, by, outcome, from_score, to_score, comment }] }   HR / the moderation committee
 *   data.attestation = { response: 'agree' | 'disagree', comment, at }                                      the employee
 *   data.closed_at (+ closed_by, close_comment when HR closed it)                                           the appraisal is closed
 *   data.rounds = [...]                                                                                     earlier results, kept when HR reopens (reassessment)
 * A completed appraisal can be calibrated until it is closed. The employee attests once, which closes it. To change a closed
 * appraisal HR reopens it (existing "reopen"), which keeps the old result in `rounds`.
 */

export const CALIBRATION_EVENTS = { calibrated: 'performance.appraisal.calibrated', disagreed: 'performance.appraisal.disagreed' } as const
const MY_APPRAISAL_URL = '/self-services/performance/appraisal'
const HR_APPRAISAL_URL = '/hrms/performance-management'

export type TCalibrationDeps = {
  calibrationRepo: TMySqlPerformanceCalibrationRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
}

type TData = Record<string, unknown>
type TCalibrationEntry = { at: string; by: number; outcome: 'confirmed' | 'adjusted'; from_score: number | null; to_score: number | null; comment: string }
type TCalibration = { original_score: number | null; history: TCalibrationEntry[] }
type TTrail = { stage: string; action: string; by?: number; at: string; comment?: string }

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))
const dataOf = (a: PfAppraisal) => (a.data ?? {}) as TData
const calibrationOf = (a: PfAppraisal) => dataOf(a).calibration as TCalibration | undefined
const trailOf = (a: PfAppraisal, entry: Omit<TTrail, 'at'>) => ({ trail: [...((dataOf(a).trail as TTrail[] | undefined) ?? []), { ...entry, at: new Date().toISOString() }] })
const maxScoreOf = (cycleData: unknown) => Number((cycleData as TData | null | undefined)?.max_score_limit ?? 100)
const round = (value: number, decimals: number) => Number(value.toFixed(decimals))

/** the appraisal as it stands: current score, whether it was calibrated, attested or closed (employee and HR both see this) */
export const calibrationView = (a: PfAppraisal) => {
  const d = dataOf(a)
  const calibration = calibrationOf(a)
  const attestation = d.attestation as { response?: string; comment?: string; at?: string } | undefined
  return {
    calibrated: Boolean(calibration?.history.length),
    original_score: calibration ? calibration.original_score : null,
    calibration_history: calibration?.history ?? [],
    attested_at: attestation?.at ?? null,
    attestation_response: attestation?.response ?? null,
    attestation_comment: attestation?.comment ?? null,
    closed_at: (d.closed_at as string | undefined) ?? null,
    closed_by_hr: Boolean(d.closed_by),
    rounds: ((d.rounds as unknown[] | undefined) ?? []).length,
  }
}

/** HR: the completed appraisals of a cycle with their scores, by department, so ratings can be compared and normalised */
export const calibrationListUseCase = async (deps: TCalibrationDeps, cycleId: number) => {
  const { calibrationRepo } = deps
  const cycle = await calibrationRepo.findCycleById(cycleId)
  if (!cycle) throw notFoundError('Appraisal cycle', cycleId)
  const appraisals = await calibrationRepo.findCompletedAppraisals(cycleId)
  const people = await peopleByIds(appraisals.map((a) => a.employee_id))
  const rows = appraisals.map((a) => {
    const p = people.get(a.employee_id ?? 0)
    const view = calibrationView(a)
    return {
      id: String(a.id),
      employee: p ? { id: p.id, name: p.employee_name, code: p.code, position: p.designation, department: p.department } : null,
      department: p?.department ?? 'No department',
      final_score: num(dataOf(a).final_score),
      potential_rating: num(dataOf(a).potential_rating),
      ...view,
    }
  })
  const scores = (list: typeof rows) => list.map((r) => r.final_score).filter((s): s is number => s !== null)
  const average = (list: number[]) => (list.length ? Number((list.reduce((s, v) => s + v, 0) / list.length).toFixed(2)) : null)
  const byDepartment = new Map<string, typeof rows>()
  for (const r of rows) byDepartment.set(r.department, [...(byDepartment.get(r.department) ?? []), r])
  const departments = [...byDepartment.entries()]
    .map(([department, list]) => {
      const s = scores(list)
      return { department, count: list.length, average: average(s), min: s.length ? Math.min(...s) : null, max: s.length ? Math.max(...s) : null, calibrated: list.filter((r) => r.calibrated).length }
    })
    .sort((a, b) => a.department.localeCompare(b.department))
  return {
    cycle: { id: String(cycle.id), title: String((cycle.data as TData | null)?.title ?? ''), max_score: maxScoreOf(cycle.data) },
    overall: { count: rows.length, average: average(scores(rows)), calibrated: rows.filter((r) => r.calibrated).length, attested: rows.filter((r) => r.attested_at).length, closed: rows.filter((r) => r.closed_at).length },
    departments,
    rows,
  }
}

const loadCompleted = async (deps: TCalibrationDeps, id: number, transaction: Transaction) => {
  const appraisal = await deps.calibrationRepo.findAppraisalById(id, transaction)
  if (!appraisal || !appraisal.employee_id || !appraisal.cycle_id) throw notFoundError('Appraisal', id)
  return appraisal
}

/**
 * HR / the moderation committee records an outcome on a completed appraisal: "confirmed" keeps the score, "adjusted" sets a new one
 * (inside 0 and the cycle's top score). The score before is kept in the history, the review (My Reviews) follows the new score.
 */
export const appraisalCalibrateUseCase = async (
  deps: TCalibrationDeps,
  appraisalId: number,
  input: { outcome: 'confirmed' | 'adjusted'; final_score?: number; comment: string },
  actorId: number,
  transaction: Transaction,
) => {
  const { calibrationRepo } = deps
  const appraisal = await loadCompleted(deps, appraisalId, transaction)
  if (appraisal.status !== 'completed') throw conflictError('Only a completed appraisal can be calibrated', 'The appraisal has to go through every workflow step first.')
  if (dataOf(appraisal).closed_at) throw conflictError('This appraisal is closed', 'Reopen it first if its result has to change (reassessment).')
  const [cycle, rules] = await Promise.all([calibrationRepo.findCycleById(appraisal.cycle_id!, transaction), loadRules(transaction)])
  const before = num(dataOf(appraisal).final_score)
  let after = before
  if (input.outcome === 'adjusted') {
    if (input.final_score === undefined || input.final_score === null) throw badRequestError('Enter the new score', 'An adjusted outcome needs the new final score.')
    const max = maxScoreOf(cycle?.data)
    if (input.final_score < 0 || input.final_score > max) throw badRequestError('Score out of range', `The score has to be between 0 and ${max}.`)
    after = round(input.final_score, Math.min(4, Math.max(0, Number(rules.decimal_point ?? 0))))
    if (after === before) throw badRequestError('The score did not change', 'Choose "confirmed" to keep the score.')
  }
  const comment = input.comment.trim()
  const entry: TCalibrationEntry = { at: new Date().toISOString(), by: actorId, outcome: input.outcome, from_score: before, to_score: after, comment }
  const calibration: TCalibration = { original_score: calibrationOf(appraisal)?.original_score ?? before, history: [...(calibrationOf(appraisal)?.history ?? []), entry] }
  appraisal.data = {
    ...dataOf(appraisal),
    final_score: after,
    calibration,
    ...trailOf(appraisal, { stage: 'Calibration', action: input.outcome === 'adjusted' ? `moderation committee changed the score from ${before} to ${after}` : 'moderation committee confirmed the score', by: actorId, comment }),
  }
  appraisal.updated_by = actorId
  await calibrationRepo.saveAppraisal(appraisal, transaction)
  const review = await calibrationRepo.findCompletedReview(appraisal.cycle_id!, appraisal.employee_id!, transaction)
  if (review && after !== before) {
    review.data = { ...(review.data ?? {}), score: after }
    await calibrationRepo.saveReview(review, transaction)
  }
  if (input.outcome === 'adjusted') {
    await sendHrNotification(
      {
        eventKey: CALIBRATION_EVENTS.calibrated,
        recipientIds: [appraisal.employee_id],
        entityId: appraisal.id,
        code: String((cycle?.data as TData | null)?.title ?? ''),
        subjectName: String((cycle?.data as TData | null)?.title ?? ''),
        modulePath: MY_APPRAISAL_URL,
        createdBy: actorId,
        replacements: { '#Cycle': String((cycle?.data as TData | null)?.title ?? ''), '#Comment': comment },
      },
      deps.notificationRepo,
      transaction,
    )
  }
  return { id: String(appraisal.id), final_score: after, ...calibrationView(appraisal) }
}

/** the employee agrees or disagrees with the final appraisal (once); this closes the appraisal. HR hears about a disagreement. */
export const appraisalAttestUseCase = async (
  deps: TCalibrationDeps,
  appraisalId: number,
  input: { response: 'agree' | 'disagree'; comment?: string },
  employeeId: number,
  transaction: Transaction,
) => {
  const appraisal = await loadCompleted(deps, appraisalId, transaction)
  if (appraisal.employee_id !== employeeId) throw notFoundError('Appraisal', appraisalId)
  if (appraisal.status !== 'completed') throw conflictError('The appraisal is not final yet', 'You can attest once every workflow step is done.')
  if (dataOf(appraisal).closed_at) throw conflictError('This appraisal is already closed', 'You can attest only once.')
  const comment = input.comment?.trim() ?? ''
  if (input.response === 'disagree' && !comment) throw badRequestError('A comment is required', 'Tell us why you disagree with the result.')
  const at = new Date().toISOString()
  appraisal.data = {
    ...dataOf(appraisal),
    attestation: { response: input.response, comment, at },
    closed_at: at,
    ...trailOf(appraisal, { stage: 'Employee', action: input.response === 'agree' ? 'attested: agrees with the result' : 'attested: disagrees with the result', by: employeeId, comment }),
  }
  appraisal.updated_by = employeeId
  await deps.calibrationRepo.saveAppraisal(appraisal, transaction)
  if (input.response === 'disagree') {
    const [cycle, organizationId, people] = await Promise.all([deps.calibrationRepo.findCycleById(appraisal.cycle_id!, transaction), employeeOrganizationId(employeeId, transaction), peopleByIds([employeeId], transaction)])
    const admins = await deps.calibrationRepo.findAdminIds(organizationId, transaction)
    await sendHrNotification(
      {
        eventKey: CALIBRATION_EVENTS.disagreed,
        recipientIds: admins,
        entityId: appraisal.id,
        code: people.get(employeeId)?.code ?? '',
        subjectName: people.get(employeeId)?.employee_name ?? '',
        modulePath: HR_APPRAISAL_URL,
        createdBy: employeeId,
        replacements: { '#Employee': people.get(employeeId)?.employee_name ?? '', '#Cycle': String((cycle?.data as TData | null)?.title ?? ''), '#Comment': comment },
      },
      deps.notificationRepo,
      transaction,
    )
  }
  return { id: String(appraisal.id), ...calibrationView(appraisal) }
}

/** HR closes a completed appraisal the employee did not attest (for example after the deadline) */
export const appraisalCloseUseCase = async (deps: TCalibrationDeps, appraisalId: number, comment: string, actorId: number, transaction: Transaction) => {
  const appraisal = await loadCompleted(deps, appraisalId, transaction)
  if (appraisal.status !== 'completed') throw conflictError('Only a completed appraisal can be closed')
  if (dataOf(appraisal).closed_at) throw conflictError('This appraisal is already closed')
  const at = new Date().toISOString()
  appraisal.data = { ...dataOf(appraisal), closed_at: at, closed_by: actorId, close_comment: comment.trim(), ...trailOf(appraisal, { stage: 'HR', action: 'closed the appraisal without the employee attestation', by: actorId, comment: comment.trim() }) }
  appraisal.updated_by = actorId
  await deps.calibrationRepo.saveAppraisal(appraisal, transaction)
  return { id: String(appraisal.id), ...calibrationView(appraisal) }
}

/**
 * Reassessment: what a reopened (completed) appraisal had is kept as a round, and its calibration, attestation and closing
 * are cleared for the next round. Returns the data to store (the caller saves it).
 */
export const reassessmentData = (data: TData, reopenedBy: number, reason: string): TData => {
  const { calibration, attestation, closed_at, closed_by, close_comment, completed_at, ...rest } = data
  const round = {
    round: ((data.rounds as unknown[] | undefined) ?? []).length + 1,
    final_score: data.final_score ?? null,
    manager_comment: data.manager_comment ?? '',
    completed_at: completed_at ?? null,
    calibration: calibration ?? null,
    attestation: attestation ?? null,
    closed_at: closed_at ?? null,
    reopened_at: new Date().toISOString(),
    reopened_by: reopenedBy,
    reason,
  }
  void closed_by
  void close_comment
  return { ...rest, rounds: [...((data.rounds as unknown[] | undefined) ?? []), round] }
}
