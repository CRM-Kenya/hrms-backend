import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import { isHrAdmin } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/hrAdminAccess'
import type { HrReportDefinition } from '@/infrastructure/orm/sqlize/models/HrReportDefinition'
import type { HrReportSchedule } from '@/infrastructure/orm/sqlize/models/HrReportSchedule'
import { TDashboardCard, TDashboardChart } from '@/infrastructure/orm/sqlize/models/HrReportDashboard'
import { mySqlReportsAnalyticsDataRepository as reportsAnalyticsData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlReportsAnalyticsDataRepository'
import { MODULES, TObject, TProp, TRow, getObject, getObjects, loadRows } from '@/application/useCase/hrms/reportRegistry'

export type TFilter = { property: string; op: string; value?: string; value2?: string }
export type TRunInput = { object_key: string; properties: string[]; filters?: TFilter[]; q?: string; page?: number; pageSize?: number; sort_by?: string; sort_dir?: string }

const OPS = ['eq', 'neq', 'contains', 'gt', 'gte', 'lt', 'lte', 'between', 'empty', 'not_empty']
const MASK = '••••'
const SETTINGS_KEY = 'general'
const MAX_ROWS_EXPORT = 20000

/* ---------------------------------- settings --------------------------------- */

type TSettings = { share_requires_approval: boolean; approval_workflow_id: number | null; pii_fields: string[] | null }

const readSettings = async (t?: Transaction): Promise<TSettings> => {
  const row = await reportsAnalyticsData.hrReportSetting.findOne({ where: { setting_key: SETTINGS_KEY }, transaction: t })
  const v = (row?.setting_value ?? {}) as Partial<TSettings>
  return { share_requires_approval: Boolean(v.share_requires_approval), approval_workflow_id: v.approval_workflow_id ?? null, pii_fields: Array.isArray(v.pii_fields) ? v.pii_fields : null }
}

/** "object.property" keys that count as personal data: the saved list, or the defaults from the registry */
const piiSet = (settings: TSettings) =>
  new Set(settings.pii_fields ?? getObjects().flatMap((o) => o.props.filter((p) => p.pii).map((p) => `${o.key}.${p.key}`)))

export const reportSettingsUseCase = async (t: Transaction) => {
  const s = await readSettings(t)
  const workflow = s.approval_workflow_id ? await reportsAnalyticsData.approvalWorkflow.findByPk(s.approval_workflow_id, { attributes: ['id', 'name'], transaction: t }) : null
  return { share_requires_approval: s.share_requires_approval, approval_workflow_id: s.approval_workflow_id, approval_workflow_name: workflow?.name ?? null, pii_fields: [...piiSet(s)] }
}

export const reportSettingsSaveUseCase = async (input: { share_requires_approval: boolean; approval_workflow_id?: number | null; pii_fields: string[] }, actorId: number, t: Transaction) => {
  const valid = new Set(getObjects().flatMap((o) => o.props.map((p) => `${o.key}.${p.key}`)))
  const bad = input.pii_fields.find((f) => !valid.has(f))
  if (bad) throw badRequestError(`"${bad}" is not a report property.`)
  if (input.share_requires_approval && !input.approval_workflow_id) throw badRequestError('Choose an approval workflow when sharing needs approval.')
  if (input.approval_workflow_id) {
    const wf = await reportsAnalyticsData.approvalWorkflow.findByPk(input.approval_workflow_id, { attributes: ['id'], transaction: t })
    if (!wf) throw notFoundError('Approval workflow', input.approval_workflow_id)
  }
  const value = { share_requires_approval: input.share_requires_approval, approval_workflow_id: input.approval_workflow_id ?? null, pii_fields: [...new Set(input.pii_fields)] }
  const row = await reportsAnalyticsData.hrReportSetting.findOne({ where: { setting_key: SETTINGS_KEY }, transaction: t })
  if (row) await row.update({ setting_value: value, updated_by: actorId }, { transaction: t })
  else await reportsAnalyticsData.hrReportSetting.create({ setting_key: SETTINGS_KEY, setting_value: value, created_by: actorId } as never, { transaction: t })
  await audit('settings_updated', 'settings', null, 'Reports settings', `Sharing approval ${value.share_requires_approval ? 'on' : 'off'}, ${value.pii_fields.length} personal data fields`, actorId, t)
  return reportSettingsUseCase(t)
}

/* ------------------------------------ audit ----------------------------------- */

const audit = (action: string, targetType: string, targetId: string | number | null, targetName: string | null, detail: string | null, actorId: number, t: Transaction) =>
  reportsAnalyticsData.hrReportAudit.create({ action, target_type: targetType, target_id: targetId === null ? null : String(targetId), target_name: targetName, detail, actor_id: actorId, created_by: actorId } as never, { transaction: t })

export const reportAuditUseCase = async (query: { action?: string; q?: string; from?: string; to?: string; page: number; pageSize: number }, t: Transaction) => {
  const where: Record<string, unknown> = {}
  if (query.action) where.action = query.action
  if (query.q) where[Op.or as never] = [{ target_name: { [Op.like]: `%${query.q}%` } }, { detail: { [Op.like]: `%${query.q}%` } }] as never
  if (query.from || query.to) where.created_at = { ...(query.from ? { [Op.gte]: dayjs(query.from).startOf('day').toDate() } : {}), ...(query.to ? { [Op.lte]: dayjs(query.to).endOf('day').toDate() } : {}) }
  const result = await reportsAnalyticsData.hrReportAudit.findAndCountAll({ where, order: [['id', 'DESC']], limit: query.pageSize, offset: (query.page - 1) * query.pageSize, transaction: t })
  const people = await peopleByIds(result.rows.map((r) => r.actor_id), t)
  const actions = (await reportsAnalyticsData.hrReportAudit.findAll({ attributes: ['action'], group: ['action'], raw: true, transaction: t })).map((r) => r.action)
  return {
    count: result.count,
    actions,
    rows: result.rows.map((r) => ({ id: String(r.id), action: r.action, target_type: r.target_type, target_id: r.target_id, target_name: r.target_name, detail: r.detail, actor: people.get(r.actor_id ?? 0) ?? null, created_at: r.created_at })),
  }
}

/* ----------------------------------- catalog ---------------------------------- */

export const reportCatalogUseCase = async (t: Transaction) => {
  const pii = piiSet(await readSettings(t))
  const custom = await reportsAnalyticsData.hrReportDefinition.findAll({ where: { is_active: 1 }, attributes: ['module_key'], transaction: t })
  const objects = getObjects()
  return {
    modules: MODULES.map((m) => ({
      ...m,
      object_count: objects.filter((o) => o.module === m.key).length,
      report_count: objects.filter((o) => o.module === m.key).length + custom.filter((c) => c.module_key === m.key).length,
    })),
    objects: objects.map((o) => ({ key: o.key, label: o.label, module: o.module, description: o.description, properties: o.props.map((p) => ({ key: p.key, label: p.label, type: p.type, pii: pii.has(`${o.key}.${p.key}`) })) })),
  }
}

/* ------------------------------------ engine ---------------------------------- */

const objectOf = (key: string) => {
  const o = getObject(key)
  if (!o) throw badRequestError(`"${key}" is not a report data object.`)
  return o
}
const propOf = (o: TObject, key: string) => {
  const p = o.props.find((x) => x.key === key)
  if (!p) throw badRequestError(`"${key}" is not a property of ${o.label}.`)
  return p
}
const checkFilters = (o: TObject, filters: TFilter[] = []) =>
  filters.forEach((f) => {
    propOf(o, f.property)
    if (!OPS.includes(f.op)) throw badRequestError(`Filter operator "${f.op}" is not supported.`)
    if (!['empty', 'not_empty'].includes(f.op) && (f.value === undefined || f.value === '')) throw badRequestError(`Give a value for the filter on "${f.property}".`)
    if (f.op === 'between' && (f.value2 === undefined || f.value2 === '')) throw badRequestError(`Give both values for the "between" filter on "${f.property}".`)
  })

const compare = (cell: string | number | null, p: TProp, f: TFilter) => {
  const empty = cell === null || cell === ''
  if (f.op === 'empty') return empty
  if (f.op === 'not_empty') return !empty
  if (empty) return f.op === 'neq'
  const text = String(cell).toLowerCase()
  const a = f.value ?? ''
  if (f.op === 'contains') return text.includes(a.toLowerCase())
  if (f.op === 'eq') return text === a.toLowerCase()
  if (f.op === 'neq') return text !== a.toLowerCase()
  const num = p.type === 'number'
  const x: string | number = num ? Number(cell) : String(cell).slice(0, a.length > 10 ? 16 : 10)
  const lo: string | number = num ? Number(a) : a
  const hi: string | number = num ? Number(f.value2) : (f.value2 ?? '')
  if (f.op === 'gt') return x > lo
  if (f.op === 'gte') return x >= lo
  if (f.op === 'lt') return x < lo
  if (f.op === 'lte') return x <= lo
  return x >= lo && x <= hi
}

const filtered = (rows: TRow[], o: TObject, filters: TFilter[] = [], q?: string) => {
  const search = q?.trim().toLowerCase()
  return rows.filter((r) => {
    if (!filters.every((f) => compare(r[f.property] ?? null, propOf(o, f.property), f))) return false
    return !search || Object.values(r).some((v) => v !== null && String(v).toLowerCase().includes(search))
  })
}

type TRunOpts = { mask: boolean; exporting?: boolean; piiKeys: Set<string> }

const runWith = async (input: TRunInput, opts: TRunOpts) => {
  const o = objectOf(input.object_key)
  if (!input.properties.length) throw badRequestError('Choose at least one property for the report.')
  const props = input.properties.map((k) => propOf(o, k))
  checkFilters(o, input.filters)
  let rows: TRow[]
  try {
    rows = await loadRows(o)
  } catch (error) {
    throw badRequestError(`${o.label} could not be loaded: ${(error as Error).message.slice(0, 120)}`)
  }
  let list = filtered(rows, o, input.filters, input.q)
  if (input.sort_by) {
    const sp = propOf(o, input.sort_by)
    const dir = input.sort_dir === 'desc' ? -1 : 1
    list = [...list].sort((a, b) => {
      const x = a[sp.key]
      const y = b[sp.key]
      if (x === y) return 0
      if (x === null) return 1
      if (y === null) return -1
      return (sp.type === 'number' ? Number(x) - Number(y) : String(x).localeCompare(String(y))) * dir
    })
  }
  const pageSize = opts.exporting ? MAX_ROWS_EXPORT : Math.min(Math.max(input.pageSize ?? 10, 1), 100)
  const page = opts.exporting ? 1 : Math.max(input.pageSize ? (input.page ?? 1) : (input.page ?? 1), 1)
  const slice = list.slice((page - 1) * pageSize, page * pageSize)
  const masked = new Set(props.filter((p) => opts.mask && opts.piiKeys.has(`${o.key}.${p.key}`)).map((p) => p.key))
  return {
    object_key: o.key,
    object_label: o.label,
    columns: props.map((p) => ({ key: p.key, label: p.label, type: p.type, pii: opts.piiKeys.has(`${o.key}.${p.key}`) })),
    rows: slice.map((r, i) => ({ sn: (page - 1) * pageSize + i + 1, ...Object.fromEntries(props.map((p) => [p.key, masked.has(p.key) && r[p.key] !== null ? MASK : r[p.key]])) })),
    count: list.length,
    masked: [...masked],
  }
}

/** preview while building a report: the person is an HRMS admin, so nothing is masked */
export const reportPreviewUseCase = async (input: TRunInput, t: Transaction) => runWith(input, { mask: false, piiKeys: piiSet(await readSettings(t)) })

export const reportChartUseCase = async (input: { object_key: string; group_by: string; filters?: TFilter[] }) => {
  const o = objectOf(input.object_key)
  const p = propOf(o, input.group_by)
  checkFilters(o, input.filters)
  let rows: TRow[]
  try {
    rows = await loadRows(o)
  } catch (error) {
    throw badRequestError(`${o.label} could not be loaded: ${(error as Error).message.slice(0, 120)}`)
  }
  const list = filtered(rows, o, input.filters)
  const counts = new Map<string, number>()
  list.forEach((r) => {
    const label = r[p.key] === null || r[p.key] === '' ? 'Not set' : String(r[p.key])
    counts.set(label, (counts.get(label) ?? 0) + 1)
  })
  const order = p.order
  const data = [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => (order ? (order.indexOf(a.label) < 0 ? 999 : order.indexOf(a.label)) - (order.indexOf(b.label) < 0 ? 999 : order.indexOf(b.label)) : b.value - a.value))
  return { object_key: o.key, group_by: p.key, group_label: p.label, total: list.length, data: data.slice(0, 30) }
}

const cardValue = async (card: TDashboardCard) => {
  const o = objectOf(card.object_key)
  let rows: TRow[]
  try {
    rows = await loadRows(o)
  } catch {
    return null
  }
  if (card.metric === 'count') return rows.length
  const p = card.property ? propOf(o, card.property) : null
  const values = rows.map((r) => (p ? Number(r[p.key]) : NaN)).filter((v) => Number.isFinite(v))
  if (!values.length) return 0
  const sum = values.reduce((a, b) => a + b, 0)
  return Math.round((card.metric === 'sum' ? sum : sum / values.length) * 100) / 100
}

/* --------------------------------- saved reports ------------------------------- */

const defaultReport = (o: TObject) => ({ id: `d:${o.key}`, name: o.label, description: o.description, module_key: o.module, object_key: o.key, is_default: true })

/** a report reference is a saved id or d:<object>; returns what is needed to run it */
const resolveReport = async (ref: string, t: Transaction) => {
  if (ref.startsWith('d:')) {
    const o = objectOf(ref.slice(2))
    return { id: ref, name: o.label, description: o.description, module_key: o.module, object_key: o.key, properties: o.props.map((p) => p.key), filters: [] as TFilter[], is_default: true, owner_id: null as number | null, shared_with: [] as number[], share_status: 'none' }
  }
  const row = await reportsAnalyticsData.hrReportDefinition.findOne({ where: { id: Number(ref), is_active: 1 }, transaction: t })
  if (!row) throw notFoundError('Report', Number(String(ref).replace(/\D/g, '')) || 0)
  return { id: String(row.id), name: row.name, description: row.description, module_key: row.module_key, object_key: row.object_key, properties: row.config.properties, filters: (row.config.filters ?? []) as TFilter[], is_default: false, owner_id: row.owner_id, shared_with: row.shared_with ?? [], share_status: row.share_status as string }
}

const definitionView = (r: HrReportDefinition, people: Map<number, { employee_name: string; code: string }>) => ({
  id: String(r.id), name: r.name, description: r.description, module_key: r.module_key, object_key: r.object_key, is_default: false,
  properties: r.config.properties, filters: r.config.filters ?? [], owner: r.owner_id ? (people.get(r.owner_id) ?? null) : null,
  shared_with: r.shared_with ?? [], share_status: r.share_status, created_at: r.created_at, updated_at: r.updated_at,
})

export const reportLibraryUseCase = async (query: { module?: string; q?: string; page: number; pageSize: number }, t: Transaction) => {
  const q = query.q?.trim().toLowerCase()
  const defaults = getObjects().filter((o) => !query.module || o.module === query.module).map(defaultReport)
  const custom = await reportsAnalyticsData.hrReportDefinition.findAll({ where: { is_active: 1, ...(query.module ? { module_key: query.module } : {}) }, order: [['id', 'DESC']], transaction: t })
  const people = await peopleByIds(custom.map((c) => c.owner_id), t)
  const all = [
    ...defaults.map((d) => ({ ...d, properties: [] as string[], filters: [], owner: null, shared_with: [] as number[], share_status: 'none', created_at: null as Date | null, updated_at: null as Date | null })),
    ...custom.map((c) => definitionView(c, people)),
  ].filter((r) => !q || r.name.toLowerCase().includes(q))
  return { count: all.length, rows: all.slice((query.page - 1) * query.pageSize, query.page * query.pageSize) }
}

export const reportOverviewUseCase = async (t: Transaction) => {
  const [recent, schedules] = await Promise.all([
    reportsAnalyticsData.hrReportDefinition.findAll({ where: { is_active: 1 }, order: [['id', 'DESC']], limit: 6, transaction: t }),
    reportsAnalyticsData.hrReportSchedule.findAll({ where: { status: 'active' }, order: [['start_date', 'ASC']], limit: 3, transaction: t }),
  ])
  const people = await peopleByIds([...recent.map((r) => r.owner_id), ...schedules.map((s) => s.created_by)], t)
  const { charts } = await dashboardGetUseCase('default', t)
  return {
    charts,
    recent_reports: recent.map((r) => definitionView(r, people)),
    schedules: schedules.map((s) => ({ id: String(s.id), name: s.name, report_name: s.report_name, frequency: s.frequency, start_date: s.start_date, run_time: s.run_time, created_by: people.get(s.created_by) ?? null })),
  }
}

const cleanConfig = (o: TObject, input: { properties: string[]; filters?: TFilter[] }) => {
  if (!input.properties.length) throw badRequestError('Choose at least one property for the report.')
  const properties = [...new Set(input.properties)]
  properties.forEach((k) => propOf(o, k))
  checkFilters(o, input.filters)
  return { properties, filters: input.filters ?? [] }
}

export const reportCreateUseCase = async (input: { name: string; description?: string | null; object_key: string; properties: string[]; filters?: TFilter[] }, actorId: number, t: Transaction) => {
  const o = objectOf(input.object_key)
  const config = cleanConfig(o, input)
  const row = await reportsAnalyticsData.hrReportDefinition.create({ name: input.name.trim(), description: input.description?.trim() || null, module_key: o.module, object_key: o.key, config, owner_id: actorId, share_status: 'none', is_active: 1, created_by: actorId } as never, { transaction: t })
  await audit('created', 'report', row.id, row.name, `${o.label}, ${config.properties.length} properties`, actorId, t)
  return reportGetUseCase(String(row.id), t)
}

const ownReport = async (id: number, actorId: number, t: Transaction) => {
  const row = await reportsAnalyticsData.hrReportDefinition.findOne({ where: { id, is_active: 1 }, transaction: t })
  if (!row) throw notFoundError('Report', id)
  void actorId
  return row
}

export const reportGetUseCase = async (ref: string, t: Transaction) => {
  const r = await resolveReport(ref, t)
  return r
}

export const reportUpdateUseCase = async (id: number, input: { name: string; description?: string | null; properties: string[]; filters?: TFilter[] }, actorId: number, t: Transaction) => {
  const row = await ownReport(id, actorId, t)
  const config = cleanConfig(objectOf(row.object_key), input)
  await row.update({ name: input.name.trim(), description: input.description?.trim() || null, config, updated_by: actorId }, { transaction: t })
  await audit('updated', 'report', row.id, row.name, `${config.properties.length} properties, ${config.filters.length} filters`, actorId, t)
  return reportGetUseCase(String(row.id), t)
}

export const reportRenameUseCase = async (id: number, name: string, actorId: number, t: Transaction) => {
  const row = await ownReport(id, actorId, t)
  const before = row.name
  await row.update({ name: name.trim(), updated_by: actorId }, { transaction: t })
  await audit('renamed', 'report', row.id, row.name, `From "${before}"`, actorId, t)
  return reportGetUseCase(String(row.id), t)
}

export const reportDuplicateUseCase = async (ref: string, actorId: number, t: Transaction) => {
  const src = await resolveReport(ref, t)
  const row = await reportsAnalyticsData.hrReportDefinition.create({ name: `Copy of ${src.name}`.slice(0, 150), description: src.description, module_key: src.module_key, object_key: src.object_key, config: { properties: src.properties, filters: src.filters }, owner_id: actorId, share_status: 'none', is_active: 1, created_by: actorId } as never, { transaction: t })
  await audit('duplicated', 'report', row.id, row.name, `From "${src.name}"`, actorId, t)
  return reportGetUseCase(String(row.id), t)
}

export const reportDeleteUseCase = async (id: number, actorId: number, t: Transaction) => {
  const row = await ownReport(id, actorId, t)
  await row.update({ is_active: 0, updated_by: actorId }, { transaction: t })
  await reportsAnalyticsData.hrReportSchedule.update({ status: 'cancelled', updated_by: actorId }, { where: { report_ref: String(row.id), status: 'active' }, transaction: t })
  await audit('deleted', 'report', row.id, row.name, null, actorId, t)
  return { success: true }
}

export const reportShareUseCase = async (id: number, employeeIds: number[], actorId: number, t: Transaction) => {
  const row = await ownReport(id, actorId, t)
  const ids = [...new Set(employeeIds)]
  const people = await peopleByIds(ids, t)
  const missing = ids.find((i) => !people.has(i))
  if (missing) throw notFoundError('Employee', missing)
  const approval = (await readSettings(t)).share_requires_approval
  await row.update({ shared_with: ids, share_status: ids.length ? (approval ? 'pending' : 'approved') : 'none', updated_by: actorId }, { transaction: t })
  await audit('shared', 'report', row.id, row.name, ids.length ? `${ids.length} people${approval ? ', waiting for approval' : ''}` : 'Sharing removed', actorId, t)
  return reportGetUseCase(String(row.id), t)
}

export const reportShareDecisionUseCase = async (id: number, decision: 'approved' | 'declined', actorId: number, t: Transaction) => {
  const row = await ownReport(id, actorId, t)
  if (row.share_status !== 'pending') throw conflictError('This report has no sharing request waiting for a decision.')
  await row.update({ share_status: decision, updated_by: actorId }, { transaction: t })
  await audit(decision === 'approved' ? 'share_approved' : 'share_declined', 'report', row.id, row.name, null, actorId, t)
  return reportGetUseCase(String(row.id), t)
}

/** reports other people shared with me and that are approved */
export const reportsSharedWithMeUseCase = async (actorId: number, t: Transaction) => {
  const rows = await reportsAnalyticsData.hrReportDefinition.findAll({ where: { is_active: 1, share_status: 'approved' }, order: [['id', 'DESC']], transaction: t })
  const mine = rows.filter((r) => (r.shared_with ?? []).includes(actorId))
  const people = await peopleByIds(mine.map((r) => r.owner_id), t)
  return mine.map((r) => definitionView(r, people))
}

/** run a saved or default report; non-admins only see reports shared with them, and personal data is hidden from them */
export const reportRunUseCase = async (ref: string, query: { q?: string; page?: number; pageSize?: number; sort_by?: string; sort_dir?: string; exporting?: boolean }, actorId: number, t: Transaction) => {
  const r = await resolveReport(ref, t)
  const admin = await isHrAdmin(actorId, t)
  const allowed = admin || r.owner_id === actorId || (r.share_status === 'approved' && r.shared_with.includes(actorId))
  if (!allowed) throw notFoundError('Report', Number(String(ref).replace(/\D/g, '')) || 0)
  const settings = await readSettings(t)
  const result = await runWith({ object_key: r.object_key, properties: r.properties, filters: r.filters, q: query.q, page: query.page, pageSize: query.pageSize, sort_by: query.sort_by, sort_dir: query.sort_dir }, { mask: !admin && r.owner_id !== actorId ? true : query.exporting === true && !admin, exporting: query.exporting, piiKeys: piiSet(settings) })
  if (query.exporting) {
    const o = objectOf(r.object_key)
    await audit('exported', 'report', r.id, r.name, `${result.count} rows from ${o.label}`, actorId, t)
  }
  return { report: { id: r.id, name: r.name, description: r.description, module_key: r.module_key, object_key: r.object_key, is_default: r.is_default, properties: r.properties, filters: r.filters, owner_id: r.owner_id }, ...result }
}

/**
 * B310: the rows a scheduled report sends. Runs like a download (every row, up to 20000); `mask` hides the personal data
 * fields from a recipient who is not an HRMS admin. The caller sets the organization scope of the recipient.
 */
export const reportDeliveryUseCase = async (ref: string, mask: boolean, t: Transaction) => {
  const r = await resolveReport(ref, t)
  const result = await runWith({ object_key: r.object_key, properties: r.properties, filters: r.filters }, { mask, exporting: true, piiKeys: piiSet(await readSettings(t)) })
  return { name: r.name, object_label: result.object_label, columns: result.columns, rows: result.rows, count: result.count }
}

/* ---------------------------------- schedules ---------------------------------- */

const scheduleView = (s: HrReportSchedule, people: Map<number, { employee_name: string; code: string }>) => ({
  id: String(s.id), name: s.name, report_ref: s.report_ref, report_name: s.report_name, frequency: s.frequency, start_date: s.start_date, end_date: s.end_date, run_time: s.run_time,
  share_report: Boolean(s.share_report), recipients: (s.recipients ?? []).map((id) => people.get(id) ?? { id, employee_name: `#${id}`, code: '' }), status: s.status, last_run_on: s.last_run_on, last_run_status: s.last_run_status, last_run_message: s.last_run_message, run_count: s.run_count, created_by: people.get(s.created_by) ?? null, created_at: s.created_at,
})

export const reportSchedulesUseCase = async (query: { q?: string; status?: string; page: number; pageSize: number }, t: Transaction) => {
  const where: Record<string, unknown> = {}
  if (query.status) where.status = query.status
  if (query.q) where.name = { [Op.like]: `%${query.q}%` }
  const result = await reportsAnalyticsData.hrReportSchedule.findAndCountAll({ where, order: [['id', 'DESC']], limit: query.pageSize, offset: (query.page - 1) * query.pageSize, transaction: t })
  const people = await peopleByIds([...result.rows.flatMap((s) => [s.created_by, ...(s.recipients ?? [])])], t)
  return { count: result.count, rows: result.rows.map((s) => scheduleView(s, people)) }
}

export const reportScheduleCreateUseCase = async (input: { name: string; report_ref: string; frequency: 'once' | 'daily' | 'weekly' | 'monthly'; start_date: string; end_date?: string | null; run_time: string; share_report: boolean; recipients?: number[] }, actorId: number, t: Transaction) => {
  const report = await resolveReport(input.report_ref, t)
  if (dayjs(input.start_date).isBefore(dayjs().startOf('day'))) throw badRequestError('The start date cannot be in the past.')
  if (input.end_date && dayjs(input.end_date).isBefore(dayjs(input.start_date))) throw badRequestError('The end date cannot be before the start date.')
  if (input.frequency === 'once' && input.end_date) throw badRequestError('A report that runs once has no end date.')
  const recipients = input.share_report ? [...new Set(input.recipients ?? [])] : []
  if (input.share_report && !recipients.length) throw badRequestError('Choose who the scheduled report is shared with.')
  const people = await peopleByIds(recipients, t)
  const missing = recipients.find((i) => !people.has(i))
  if (missing) throw notFoundError('Employee', missing)
  const row = await reportsAnalyticsData.hrReportSchedule.create({ name: input.name.trim(), report_ref: report.id, report_name: report.name, frequency: input.frequency, start_date: input.start_date, end_date: input.end_date ?? null, run_time: input.run_time, share_report: input.share_report ? 1 : 0, recipients, status: 'active', created_by: actorId } as never, { transaction: t })
  await audit('scheduled', 'schedule', row.id, row.name, `${report.name}, ${input.frequency} from ${input.start_date}`, actorId, t)
  const names = await peopleByIds([actorId, ...recipients], t)
  return scheduleView(row, names)
}

export const reportScheduleCancelUseCase = async (id: number, actorId: number, t: Transaction) => {
  const row = await reportsAnalyticsData.hrReportSchedule.findByPk(id, { transaction: t })
  if (!row) throw notFoundError('Schedule', id)
  if (row.status === 'cancelled') throw conflictError('This schedule is already cancelled.')
  await row.update({ status: 'cancelled', updated_by: actorId }, { transaction: t })
  await audit('schedule_cancelled', 'schedule', row.id, row.name, null, actorId, t)
  return { success: true }
}

export const reportScheduleDeleteUseCase = async (id: number, actorId: number, t: Transaction) => {
  const row = await reportsAnalyticsData.hrReportSchedule.findByPk(id, { transaction: t })
  if (!row) throw notFoundError('Schedule', id)
  await row.destroy({ transaction: t })
  await audit('schedule_deleted', 'schedule', id, row.name, null, actorId, t)
  return { success: true }
}

/* ---------------------------------- dashboards --------------------------------- */

export const DEFAULT_CHARTS: TDashboardChart[] = [
  { id: 'confirmed', title: 'Number of confirmed vs unconfirmed staff', object_key: 'employees', group_by: 'employment_status', chart_type: 'pie' },
  { id: 'service', title: 'Staff length of service distribution', object_key: 'employees', group_by: 'service_band', chart_type: 'bar' },
  { id: 'active', title: 'Number of inactive vs active staff', object_key: 'employees', group_by: 'status', chart_type: 'pie' },
  { id: 'gender', title: 'Gender distribution of staff', object_key: 'employees', group_by: 'gender', chart_type: 'pie' },
  { id: 'generation', title: 'Staff generation distribution', object_key: 'employees', group_by: 'generation', chart_type: 'bar' },
]
const DEFAULT_DASHBOARD = { id: 'default', name: 'Default dashboard', description: 'Staff demographics', is_default: true, config: { charts: DEFAULT_CHARTS, cards: [] as TDashboardCard[] } }

// the saved shape, where the id is optional on the way in (it is made when left out)
type TDashboardChartInput = Omit<TDashboardChart, 'id'> & { id?: string }
type TDashboardCardInput = Omit<TDashboardCard, 'id'> & { id?: string }

const cleanDashboardConfig = (config: { charts: TDashboardChartInput[]; cards: TDashboardCardInput[] }) => {
  if (config.charts.length > 12) throw badRequestError('A dashboard can hold up to 12 charts.')
  if (config.cards.length > 8) throw badRequestError('A dashboard can hold up to 8 number cards.')
  config.charts.forEach((c) => propOf(objectOf(c.object_key), c.group_by))
  config.cards.forEach((c) => {
    const o = objectOf(c.object_key)
    if (c.metric !== 'count') {
      if (!c.property) throw badRequestError(`Choose the property to ${c.metric} for the card "${c.title}".`)
      if (propOf(o, c.property).type !== 'number') throw badRequestError(`"${c.property}" is not a number, so it cannot be ${c.metric === 'sum' ? 'added up' : 'averaged'}.`)
    }
  })
  return { charts: config.charts.map((c, i) => ({ ...c, id: c.id || `c${i + 1}`, title: c.title.trim() })), cards: config.cards.map((c, i) => ({ ...c, id: c.id || `k${i + 1}`, title: c.title.trim() })) }
}

export const dashboardsListUseCase = async (t: Transaction) => {
  const rows = await reportsAnalyticsData.hrReportDashboard.findAll({ where: { is_active: 1 }, order: [['id', 'DESC']], transaction: t })
  const people = await peopleByIds(rows.map((r) => r.owner_id), t)
  return [
    { id: 'default', name: DEFAULT_DASHBOARD.name, description: DEFAULT_DASHBOARD.description, is_default: true, owner: null, created_at: null as Date | null, charts: DEFAULT_CHARTS.length },
    ...rows.map((r) => ({ id: String(r.id), name: r.name, description: r.description, is_default: false, owner: people.get(r.owner_id ?? 0) ?? null, created_at: r.created_at, charts: r.config.charts.length })),
  ]
}

export const dashboardGetUseCase = async (ref: string, t: Transaction) => {
  let base: { id: string; name: string; description: string | null; is_default: boolean; config: { charts: TDashboardChart[]; cards: TDashboardCard[] } }
  if (ref === 'default') base = DEFAULT_DASHBOARD
  else {
    const row = await reportsAnalyticsData.hrReportDashboard.findOne({ where: { id: Number(ref), is_active: 1 }, transaction: t })
    if (!row) throw notFoundError('Dashboard', Number(ref) || 0)
    base = { id: String(row.id), name: row.name, description: row.description, is_default: false, config: row.config }
  }
  const [charts, cards] = await Promise.all([
    Promise.all(base.config.charts.map(async (c) => {
      try {
        return { ...c, data: (await reportChartUseCase(c)).data, error: null as string | null }
      } catch (error) {
        return { ...c, data: [] as { label: string; value: number }[], error: (error as Error).message }
      }
    })),
    Promise.all(base.config.cards.map(async (c) => ({ ...c, value: await cardValue(c) }))),
  ])
  return { id: base.id, name: base.name, description: base.description, is_default: base.is_default, charts, cards }
}

export const dashboardCreateUseCase = async (input: { name: string; description?: string | null }, actorId: number, t: Transaction) => {
  const row = await reportsAnalyticsData.hrReportDashboard.create({ name: input.name.trim(), description: input.description?.trim() || null, config: { charts: [], cards: [] }, owner_id: actorId, is_active: 1, created_by: actorId } as never, { transaction: t })
  await audit('dashboard_created', 'dashboard', row.id, row.name, null, actorId, t)
  return dashboardGetUseCase(String(row.id), t)
}

export const dashboardUpdateUseCase = async (id: number, input: { name: string; description?: string | null; charts: TDashboardChartInput[]; cards: TDashboardCardInput[] }, actorId: number, t: Transaction) => {
  const row = await reportsAnalyticsData.hrReportDashboard.findOne({ where: { id, is_active: 1 }, transaction: t })
  if (!row) throw notFoundError('Dashboard', id)
  const config = cleanDashboardConfig({ charts: input.charts, cards: input.cards })
  await row.update({ name: input.name.trim(), description: input.description?.trim() || null, config, updated_by: actorId }, { transaction: t })
  await audit('dashboard_updated', 'dashboard', row.id, row.name, `${config.charts.length} charts, ${config.cards.length} cards`, actorId, t)
  return dashboardGetUseCase(String(row.id), t)
}

export const dashboardDuplicateUseCase = async (ref: string, actorId: number, t: Transaction) => {
  const src = await dashboardGetUseCase(ref, t)
  const config = {
    charts: src.charts.map((c): TDashboardChart => ({ id: c.id, title: c.title, object_key: c.object_key, group_by: c.group_by, chart_type: c.chart_type })),
    cards: src.cards.map((c): TDashboardCard => ({ id: c.id, title: c.title, object_key: c.object_key, metric: c.metric, property: c.property })),
  }
  const row = await reportsAnalyticsData.hrReportDashboard.create({ name: `Copy of ${src.name}`.slice(0, 100), description: src.description, config, owner_id: actorId, is_active: 1, created_by: actorId } as never, { transaction: t })
  await audit('dashboard_duplicated', 'dashboard', row.id, row.name, `From "${src.name}"`, actorId, t)
  return dashboardGetUseCase(String(row.id), t)
}

export const dashboardDeleteUseCase = async (id: number, actorId: number, t: Transaction) => {
  const row = await reportsAnalyticsData.hrReportDashboard.findOne({ where: { id, is_active: 1 }, transaction: t })
  if (!row) throw notFoundError('Dashboard', id)
  await row.update({ is_active: 0, updated_by: actorId }, { transaction: t })
  await audit('dashboard_deleted', 'dashboard', row.id, row.name, null, actorId, t)
  return { success: true }
}
