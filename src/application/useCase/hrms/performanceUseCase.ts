import { Op, Transaction } from 'sequelize'
import type { PfAchievement } from '@/infrastructure/orm/sqlize/models/PfAchievement'
import { mySqlPerformanceDataRepository as performanceData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPerformanceDataRepository'
import type { PfBacklog } from '@/infrastructure/orm/sqlize/models/PfBacklog'
import type { PfBulkAction } from '@/infrastructure/orm/sqlize/models/PfBulkAction'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'
import type { PfMyObjective } from '@/infrastructure/orm/sqlize/models/PfMyObjective'
import type { PfObjective } from '@/infrastructure/orm/sqlize/models/PfObjective'
import type { PfPip } from '@/infrastructure/orm/sqlize/models/PfPip'
import type { PfReview } from '@/infrastructure/orm/sqlize/models/PfReview'
import type { PfScore } from '@/infrastructure/orm/sqlize/models/PfScore'
import { peopleByIds, TPerson } from './disciplinaryShared'
import { badRequestError, notFoundError } from './employeeCommon'
import { forbiddenError } from './leaveCommon'
import { chooseOrganization, currentOrgScope } from '@/infrastructure/orm/sqlize/orgScope'
import { validateParticipants } from './performanceParticipants'
import { visibleOrganizationIds } from './performanceOrganization'
import { ensureBeforeDeadline, ensureWeightFits, loadOpenCycle, loadRules, on } from './performanceRules'

/*
 * Performance: records the screens keep per appraisal cycle. Every record table has the same shape: the
 * columns the lists filter on (cycle, employee, status) and the rest of the record as JSON, so the screens
 * get back exactly the object they sent. The database is in another region: reads run without a
 * transaction and in parallel; only writes use one.
 */

type TRow = PfCycle | PfObjective | PfBacklog | PfMyObjective | PfAchievement | PfPip | PfReview | PfScore | PfBulkAction
type TModel = typeof PfCycle
export type TKind = 'cycles' | 'objectives' | 'backlog' | 'achievements' | 'pips' | 'reviews' | 'scores'
type TBody = Record<string, unknown>

const KINDS: Record<TKind, { model: TModel; label: string; plainName?: boolean }> = {
  cycles: { model: performanceData.pfCycle, label: 'Appraisal cycle' },
  objectives: { model: performanceData.pfObjective as unknown as TModel, label: 'Objective' },
  backlog: { model: performanceData.pfBacklog as unknown as TModel, label: 'Backlog item' },
  achievements: { model: performanceData.pfAchievement as unknown as TModel, label: 'Achievement' },
  pips: { model: performanceData.pfPip as unknown as TModel, label: 'Improvement plan' },
  reviews: { model: performanceData.pfReview as unknown as TModel, label: 'Review' },
  scores: { model: performanceData.pfScore as unknown as TModel, label: 'Score', plainName: true },
}

export const omit = (o: TBody, keys: string[]): TBody => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)))
const text = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const idOrNull = (v: unknown) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}
/** fields that live in columns (or are filled in on the way out) and never go into the JSON */
const COLUMN_FIELDS = ['id', 'cycle', 'cycle_id', 'employee_id', 'organization_id', 'status', 'created_at', 'employee_name', 'employee_code', 'position']

export const asView = (row: TRow, people?: Map<number, TPerson>, plainName = false): TBody => {
  const person = row.employee_id ? people?.get(row.employee_id) : undefined
  const cycle = row.cycle_id ? String(row.cycle_id) : null
  const stored = (row.data ?? {}) as TBody
  return {
    ...stored,
    id: String(row.id),
    cycle,
    cycle_id: cycle,
    employee_id: row.employee_id ? String(row.employee_id) : null,
    ...((row as { organization_id?: number | null }).organization_id !== undefined ? { organization_id: (row as { organization_id?: number | null }).organization_id ?? null } : {}),
    ...(row.status !== null && row.status !== undefined ? { status: row.status } : {}),
    created_at: row.created_at,
    ...(person
      ? { employee_code: person.code, employee_name: plainName ? person.employee_name : `${person.employee_name} (${person.code})`, position: person.designation ?? '' }
      : {}),
  }
}

/** splits an incoming record into the filter columns and the JSON part */
const split = (body: TBody) => {
  const data: TBody = {}
  Object.entries(body).forEach(([k, v]) => {
    if (!COLUMN_FIELDS.includes(k) && v !== undefined) data[k] = v
  })
  // the stored name of an employee is never kept: it is looked up again when read
  return {
    data,
    cycle_id: idOrNull(body.cycle_id ?? body.cycle),
    employee_id: idOrNull(body.employee_id),
    organization_id: idOrNull(body.organization_id),
    status: body.status === undefined || body.status === null ? undefined : text(body.status),
  }
}

const ensureCycle = async (cycleId: number | null, transaction?: Transaction) => {
  if (cycleId && !(await performanceData.pfCycle.findByPk(cycleId, { attributes: ['id'], transaction }))) throw notFoundError('Appraisal cycle', cycleId)
}
const ensureEmployee = async (employeeId: number | null, transaction?: Transaction) => {
  if (employeeId && !(await performanceData.employee.findByPk(employeeId, { attributes: ['id'], transaction }))) throw notFoundError('Employee', employeeId)
}

/* ------------------------------ plain records ------------------------------ */

export const recordListUseCase = async (kind: TKind, filter: { cycle_id?: number; employee_id?: number } = {}, actorId?: number) => {
  const { model, plainName } = KINDS[kind]
  const where: Record<string, unknown> = {}
  if (filter.cycle_id) where.cycle_id = filter.cycle_id
  if (filter.employee_id) where.employee_id = filter.employee_id
  let rows = await model.findAll({ where, order: [['id', 'DESC']], limit: 5000 })
  // the cycle list is open to every signed-in employee: an HR admin sees the cycles of their organizations, an employee those of their own
  if (kind === 'cycles' && actorId && !currentOrgScope()) {
    const visible = await visibleOrganizationIds(actorId)
    rows = rows.filter((r) => !(r as PfCycle).organization_id || visible.includes(Number((r as PfCycle).organization_id)))
  }
  const people = await peopleByIds(rows.map((r) => r.employee_id))
  return rows.map((r) => asView(r, people, plainName))
}

const viewOne = async (kind: TKind, row: TRow) => {
  const people = await peopleByIds([row.employee_id])
  return asView(row, people, KINDS[kind].plainName)
}

const prepare = async (kind: TKind, body: TBody, transaction: Transaction) => {
  const parts = split(body)
  if (kind !== 'cycles') await ensureCycle(parts.cycle_id, transaction)
  await ensureEmployee(parts.employee_id, transaction)
  if (kind === 'cycles' && 'participants' in parts.data) parts.data = { ...parts.data, participants: validateParticipants(parts.data.participants) }
  return parts
}

export const recordCreateUseCase = async (kind: TKind, body: TBody, actorId: number, transaction: Transaction) => {
  const parts = await prepare(kind, body, transaction)
  if (kind === 'reviews' && parts.data.reviewer_id) {
    const reviewer = await performanceData.employee.findByPk(Number(parts.data.reviewer_id), { attributes: ['id', 'employee_name'], transaction })
    if (!reviewer) throw notFoundError('Employee', Number(parts.data.reviewer_id))
    parts.data = { ...parts.data, reviewer_id: reviewer.id, reviewer: reviewer.employee_name }
  }
  // a cycle belongs to one organization of the admin; a company or department objective was given its organization by the bulk create
  const organization = kind === 'cycles' ? chooseOrganization(parts.organization_id) : kind === 'objectives' ? parts.organization_id : undefined
  const row = await KINDS[kind].model.create({ data: parts.data, cycle_id: kind === 'cycles' ? null : parts.cycle_id, employee_id: parts.employee_id, ...(organization !== undefined ? { organization_id: organization } : {}), status: parts.status ?? null, created_by: actorId } as never, { transaction })
  return viewOne(kind, row)
}

export const recordUpdateUseCase = async (kind: TKind, id: number, patch: TBody, actorId: number, transaction: Transaction) => {
  const row = await KINDS[kind].model.findByPk(id, { transaction })
  if (!row) throw notFoundError(KINDS[kind].label, id)
  const parts = await prepare(kind, patch, transaction)
  row.data = { ...(row.data ?? {}), ...parts.data }
  if (parts.status !== undefined) row.status = parts.status
  if (patch.employee_id !== undefined) row.employee_id = parts.employee_id
  row.updated_by = actorId
  await row.save({ transaction })
  return viewOne(kind, row)
}

export const recordDeleteUseCase = async (kind: TKind, id: number, transaction: Transaction) => {
  const row = await KINDS[kind].model.findByPk(id, { transaction })
  if (!row) throw notFoundError(KINDS[kind].label, id)
  if (kind === 'cycles') {
    const used = await Promise.all([performanceData.pfMyObjective, performanceData.pfAchievement, performanceData.pfPip, performanceData.pfReview, performanceData.pfScore].map((m) => (m as unknown as TModel).count({ where: { cycle_id: id }, transaction })))
    if (used.some(Boolean)) throw badRequestError('Appraisal cycle in use', 'This cycle already has records. Archive it instead of deleting it.')
  }
  await row.destroy({ transaction })
  return { id }
}

/** objectives / scores: several rows at once; a score row may name the employee by staff id */
export const recordBulkCreateUseCase = async (kind: TKind, rows: TBody[], actorId: number, transaction: Transaction) => {
  if (kind === 'objectives') {
    const rules = await loadRules(transaction)
    const KEYS: Record<string, string[]> = { employee: ['ot_individual', 'pa_individual'], paygroup: ['ot_paygroup', 'pa_paygroup'], jobrole: ['ot_jobrole', 'pa_jobrole'], company: ['ot_company'], department: ['ot_department'] }
    for (const row of rows) {
      const keys = KEYS[text(row.scope)]
      if (keys && !keys.every((k) => on(rules, k))) throw forbiddenError('Objective type switched off', `Admins can't create ${text(row.scope) === 'employee' ? 'individual' : text(row.scope)} objectives. Change this in Performance Settings > Objectives.`)
      // a company objective belongs to the organization named as its owner; a department objective to the organization chosen with it
      if (text(row.scope) === 'company') {
        const organizationId = chooseOrganization(row.owner)
        if (!(await performanceData.organization.findByPk(organizationId ?? 0, { attributes: ['id'], transaction }))) throw notFoundError('Organization', Number(row.owner) || 0)
        row.organization_id = organizationId
        row.owner = String(organizationId)
      } else if (text(row.scope) === 'department') {
        if (!(await performanceData.department.findByPk(Number(row.owner) || 0, { attributes: ['id'], transaction }))) throw notFoundError('Department', Number(row.owner) || 0)
        row.organization_id = chooseOrganization(row.organization_id)
      }
    }
  }
  const codes = [...new Set(rows.map((r) => text(r.employee_code).trim()).filter(Boolean))]
  const byCode = new Map<string, number>()
  if (codes.length) (await performanceData.employee.findAll({ where: { code: { [Op.in]: codes } }, attributes: ['id', 'code'], transaction })).forEach((e) => byCode.set(e.code, e.id))
  const created: TBody[] = []
  for (const body of rows) {
    const withEmployee = body.employee_id ? body : { ...body, employee_id: byCode.get(text(body.employee_code).trim()) }
    created.push(await recordCreateUseCase(kind, withEmployee, actorId, transaction))
  }
  return created
}

/* -------------------------------- settings --------------------------------- */

export const settingsListUseCase = async () => {
  const rows = await performanceData.pfSetting.findAll()
  return Object.fromEntries(rows.map((r) => [r.skey, r.svalue]))
}

export const settingSaveUseCase = async (key: string, value: unknown, actorId: number, transaction: Transaction) => {
  const row = await performanceData.pfSetting.findOne({ where: { skey: key }, transaction })
  if (row) {
    row.svalue = value
    row.updated_by = actorId
    await row.save({ transaction })
  } else {
    await performanceData.pfSetting.create({ skey: key, svalue: value, created_by: actorId } as never, { transaction })
  }
  return { key }
}

/* ------------------------------ bulk activity ------------------------------ */

export const bulkActionListUseCase = async () => {
  const rows = await performanceData.pfBulkAction.findAll({ order: [['id', 'DESC']], limit: 200 })
  const people = await peopleByIds(rows.map((r) => r.created_by))
  return rows.map((r) => ({
    id: String(r.id),
    action_type: text(r.data?.action_type),
    initiator: (r.created_by && people.get(r.created_by)?.employee_name) || 'Admin',
    date: r.created_at,
    status: r.status ?? 'Successful',
    errors: (r.data?.errors as unknown[]) ?? [],
  }))
}

export const bulkActionLogUseCase = async (input: { action_type: string; errors: unknown[] }, actorId: number, transaction: Transaction) => {
  await performanceData.pfBulkAction.create({ status: input.errors.length ? 'Failed' : 'Successful', data: { action_type: input.action_type, errors: input.errors }, created_by: actorId } as never, { transaction })
  return { logged: true }
}

/* ------------------------- Self Service: my objectives ------------------------- */

const EDITABLE = ['draft', 'declined']
const myView = (row: PfMyObjective) => {
  const d = (row.data ?? {}) as TBody
  return { ...d, id: String(row.id), cycle_id: String(row.cycle_id), state: row.status, due_date: (d.due_date as string | null) ?? null, self_rating: (d.self_rating as number | null) ?? null, self_comment: text(d.self_comment) }
}

export const myObjectiveListUseCase = async (employeeId: number) => (await performanceData.pfMyObjective.findAll({ where: { employee_id: employeeId }, order: [['id', 'ASC']], limit: 2000 })).map(myView)

const ownObjective = async (id: number, employeeId: number, transaction: Transaction) => {
  const row = await performanceData.pfMyObjective.findOne({ where: { id, employee_id: employeeId }, transaction })
  if (!row) throw notFoundError('Objective', id)
  return row
}

export const ensureSelfCreate = (rules: Awaited<ReturnType<typeof loadRules>>) => {
  if (!on(rules, 'ss_create') || !on(rules, 'ot_individual') || !on(rules, 'pe_individual'))
    throw forbiddenError('Creating objectives is switched off', 'Employees cannot create their own objectives. Ask the People & Culture team.')
}

export const myObjectiveAddUseCase = async (items: TBody[], state: string, employeeId: number, transaction: Transaction) => {
  const rules = await loadRules(transaction)
  ensureSelfCreate(rules)
  const created: unknown[] = []
  for (const item of items) {
    const cycleId = idOrNull(item.cycle_id)
    if (!cycleId) throw badRequestError('Choose an appraisal cycle')
    const { data: cycle } = await loadOpenCycle(cycleId, transaction, employeeId)
    ensureBeforeDeadline(cycle)
    await ensureWeightFits(cycle, rules, employeeId, cycleId, Number(item.weight ?? 0), null, transaction)
    const data = omit(item, ['cycle_id', 'state', 'id'])
    created.push(myView(await performanceData.pfMyObjective.create({ cycle_id: cycleId, employee_id: employeeId, status: state === 'pending' ? 'pending' : 'draft', data, created_by: employeeId } as never, { transaction })))
  }
  return created
}

export const myObjectiveUpdateUseCase = async (id: number, patch: TBody, employeeId: number, transaction: Transaction) => {
  const row = await ownObjective(id, employeeId, transaction)
  const rules = await loadRules(transaction)
  // what the objective is about is locked once it was sent (unless employees may edit approved ones); progress, actual and self rating are separate
  const LOCKED = ['perspective', 'title', 'description', 'weight', 'due_date', 'measure', 'frequency', 'desired_result', 'target', 'kpi_type', 'threshold', 'data_source']
  const PROGRESS = ['progress', 'actual']
  const data = omit(patch, ['id', 'cycle_id', 'state'])
  if (('self_rating' in data || 'self_comment' in data) && row.cycle_id) {
    const sent = await performanceData.pfAppraisal.findOne({ where: { cycle_id: row.cycle_id, employee_id: employeeId }, attributes: ['id', 'status'], transaction })
    if (sent && sent.status !== 'returned') throw badRequestError('Appraisal already sent', 'Your ratings can no longer be changed because the appraisal was sent to your manager.')
  }
  const editable = EDITABLE.includes(row.status ?? '') || (row.status === 'active' && on(rules, 'ss_edit'))
  if (!editable && Object.keys(data).some((k) => LOCKED.includes(k))) throw badRequestError('Objective is locked', 'An objective that was sent for approval can no longer be edited.')
  if (Object.keys(data).some((k) => PROGRESS.includes(k)) && !on(rules, 'ss_update_scores'))
    throw forbiddenError('Updating results is switched off', 'Employees cannot update their progress outside an appraisal.')
  if ('weight' in data && row.cycle_id) {
    const { data: cycle } = await loadOpenCycle(row.cycle_id, transaction, employeeId)
    await ensureWeightFits(cycle, rules, employeeId, row.cycle_id, Number(data.weight ?? 0), row.id, transaction)
  }
  row.data = { ...(row.data ?? {}), ...data }
  row.updated_by = employeeId
  await row.save({ transaction })
  return myView(row)
}

export const myObjectiveDeleteUseCase = async (id: number, employeeId: number, transaction: Transaction) => {
  const row = await ownObjective(id, employeeId, transaction)
  if (!EDITABLE.includes(row.status ?? '')) throw badRequestError('Objective is locked', 'Only a draft objective can be deleted.')
  await row.destroy({ transaction })
  return { id }
}

export const myObjectiveSubmitUseCase = async (cycleId: number, employeeId: number, transaction: Transaction) => {
  const { data: cycle } = await loadOpenCycle(cycleId, transaction, employeeId)
  ensureBeforeDeadline(cycle)
  const [count] = await performanceData.pfMyObjective.update({ status: 'pending', updated_by: employeeId } as never, { where: { cycle_id: cycleId, employee_id: employeeId, status: { [Op.in]: EDITABLE } }, transaction })
  if (!count) throw badRequestError('Nothing to send', 'There are no draft objectives in this appraisal cycle.')
  return { submitted: count }
}

export const myObjectiveDuplicateUseCase = async (fromCycleId: number, toCycleId: number, employeeId: number, transaction: Transaction) => {
  const rules = await loadRules(transaction)
  ensureSelfCreate(rules)
  const { data: cycle } = await loadOpenCycle(toCycleId, transaction, employeeId)
  ensureBeforeDeadline(cycle)
  const source = await performanceData.pfMyObjective.findAll({ where: { cycle_id: fromCycleId, employee_id: employeeId }, transaction })
  const KEEP = ['perspective', 'title', 'description', 'weight', 'measure', 'frequency', 'desired_result', 'target', 'kpi_type', 'threshold', 'data_source']
  for (const o of source) {
    const data = Object.fromEntries(KEEP.filter((k) => (o.data ?? {})[k] !== undefined).map((k) => [k, (o.data as TBody)[k]]))
    await ensureWeightFits(cycle, rules, employeeId, toCycleId, Number(data.weight ?? 0), null, transaction)
    await performanceData.pfMyObjective.create({ cycle_id: toCycleId, employee_id: employeeId, status: 'draft', data, created_by: employeeId } as never, { transaction })
  }
  return { copied: source.length }
}

/* ------------------- HRMS > Objectives > Objective requests ------------------- */

const REQUEST_STATUS: Record<string, string> = { PENDING: 'pending', APPROVED: 'active', DECLINED: 'declined' }

export const objectiveRequestListUseCase = async (onlyEmployeeIds?: number[]) => {
  const rows = await performanceData.pfMyObjective.findAll({ where: { status: { [Op.ne]: 'draft' }, ...(onlyEmployeeIds ? { employee_id: { [Op.in]: onlyEmployeeIds } } : {}) }, order: [['id', 'ASC']], limit: 5000 })
  const [people, cycles] = await Promise.all([peopleByIds(rows.map((r) => r.employee_id)), performanceData.pfCycle.findAll({ where: { id: { [Op.in]: [...new Set(rows.map((r) => r.cycle_id).filter(Boolean))] as number[] } } })])
  const cycle = new Map(cycles.map((c) => [c.id, (c.data ?? {}) as TBody]))
  const groups = new Map<string, PfMyObjective[]>()
  rows.forEach((r) => groups.set(`${r.employee_id}-${r.cycle_id}`, [...(groups.get(`${r.employee_id}-${r.cycle_id}`) ?? []), r]))
  return [...groups.entries()]
    .map(([id, list]) => {
      const first = list[0] as PfMyObjective
      const owner = people.get(first.employee_id ?? 0)
      const c = cycle.get(first.cycle_id ?? 0) ?? {}
      const status = list.some((o) => o.status === 'pending') ? 'PENDING' : list.some((o) => o.status === 'declined') ? 'DECLINED' : 'APPROVED'
      const byPerspective = new Map<string, PfMyObjective[]>()
      list.forEach((o) => byPerspective.set(text(o.data?.perspective) || 'Objectives', [...(byPerspective.get(text(o.data?.perspective) || 'Objectives') ?? []), o]))
      return {
        id,
        owner: owner?.employee_name ?? '--',
        staff_id: owner?.code ?? '--',
        position: owner?.designation ?? '--',
        objective_type: c.use_okr && !c.use_balanced_scorecard ? 'OKR' : 'BSC',
        status,
        subsidiary: owner?.department ?? '--',
        appraisal_cycle: text(c.title),
        date: list.reduce((latest, o) => (o.created_at > latest ? o.created_at : latest), first.created_at),
        perspectives: [...byPerspective.entries()].map(([name, objectives], i) => ({
          id: `p${i + 1}`,
          name,
          weight: objectives.reduce((s, o) => s + Number(o.data?.weight ?? 0), 0),
          objectives: objectives.map((o) => ({ id: String(o.id), title: text(o.data?.title), weight: Number(o.data?.weight ?? 0), progress: text(o.data?.progress) || 'On Track', rating: (o.data?.self_rating as number | null) ?? null, comments: o.data?.self_comment ? 1 : 0 })),
        })),
      }
    })
    .reverse()
}

export const objectiveRequestStatusUseCase = async (id: string, status: string, actorId: number, transaction: Transaction, as: 'admin' | 'supervisor' = 'admin') => {
  const [employeeId, cycleId] = id.split('-').map(Number)
  const next = REQUEST_STATUS[status]
  if (!employeeId || !cycleId || !next) throw badRequestError('Invalid request')
  if (status !== 'PENDING') {
    const rules = await loadRules(transaction)
    if (!on(rules, as === 'admin' ? 'ac_admin' : 'ac_lm')) throw forbiddenError('Activating objectives is switched off', `${as === 'admin' ? 'Admins' : 'Line managers'} cannot approve or decline objectives. Change this in Performance Settings > Objectives.`)
  }
  if (as === 'supervisor') {
    const owner = await performanceData.employee.findByPk(employeeId, { attributes: ['id', 'emp_direct_supervisor_name_id'], transaction })
    if (!owner || owner.id === actorId || owner.emp_direct_supervisor_name_id !== actorId) throw notFoundError('Objective request', employeeId)
  }
  const [count] = await performanceData.pfMyObjective.update({ status: next, updated_by: actorId } as never, { where: { employee_id: employeeId, cycle_id: cycleId, status: { [Op.in]: ['pending', 'active', 'declined'] } }, transaction })
  if (!count) throw badRequestError('Request not found', 'There are no submitted objectives for this employee and cycle.')
  return { id, status }
}

/* ------------------------- achievements (both sides) ------------------------- */

/** Self Service: recognition the signed-in employee recorded for themselves or gave to a colleague, and what others gave them */
export const myAchievementListUseCase = async (employeeId: number) => {
  const rows = await performanceData.pfAchievement.findAll({ where: { [Op.or]: [{ employee_id: employeeId }, { created_by: employeeId }] }, order: [['id', 'DESC']], limit: 1000 })
  const people = await peopleByIds(rows.flatMap((r) => [r.employee_id, r.created_by]))
  return rows
    .filter((r) => r.status !== 'Rejected' || r.created_by === employeeId)
    .map((r) => {
      const mine = r.created_by === employeeId
      const direction = mine ? (r.data?.direction === 'received' ? 'received' : 'given') : 'received'
      const other = people.get((direction === 'given' ? r.employee_id : mine ? r.employee_id : r.created_by) ?? 0)
      return { ...((r.data ?? {}) as TBody), id: String(r.id), cycle_id: String(r.cycle_id ?? ''), direction, person: other?.employee_name ?? text(r.data?.person), status: r.status, created_at: r.created_at }
    })
}

/** direction 'received' records the signed-in employee's own achievement; 'given' recognises a colleague */
export const myAchievementAddUseCase = async (body: TBody, employeeId: number, transaction: Transaction) => {
  const received = body.direction === 'received'
  const recipient = received ? employeeId : idOrNull(body.employee_id)
  if (!recipient) throw badRequestError('Choose a colleague', 'Choose who you are recognising.')
  if (recipient === employeeId && !received) throw badRequestError('Choose someone else', 'You cannot recognise yourself.')
  return recordCreateUseCase('achievements', { ...omit(body, ['person']), employee_id: recipient, status: 'Pending' }, employeeId, transaction)
}

/** objective requests of the people who report directly to the signed-in employee */
export const teamObjectiveRequestListUseCase = async (managerId: number) => {
  const reports = await performanceData.employee.findAll({ where: { emp_direct_supervisor_name_id: managerId }, attributes: ['id'] })
  return reports.length ? objectiveRequestListUseCase(reports.map((r) => r.id)) : []
}
