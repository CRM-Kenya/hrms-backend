import { createHash, randomInt } from 'crypto'
import dayjs from 'dayjs'
import { Transaction } from 'sequelize'
import { mySqlWhistleblowingRepoPort } from '@/application/port/mysql/hrms/mySqlWhistleblowingRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import type { HrWhistleblowingAction } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingAction'
import type { HrWhistleblowingReport, TWbStatus } from '@/infrastructure/orm/sqlize/models/HrWhistleblowingReport'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import {
  GetApiV1HrmsWhistleblowingHandlersParams,
  PostApiV1HrmsMyWhistleblowingReportsBody,
  PostApiV1HrmsMyWhistleblowingTrackBody,
  PostApiV1HrmsWhistleblowingHandlersBody,
  PostApiV1HrmsWhistleblowingReportsIdActionsBody,
  PutApiV1HrmsWhistleblowingActionsIdBody,
  PutApiV1HrmsWhistleblowingReportsIdBody,
} from '@/domain/types/models/api.schemas'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'
import { forbiddenError } from './leaveCommon'
import { sendHrNotification } from './hrNotificationUseCase'

/**
 * B306 Whistleblowing. Two promises shape everything here:
 *  - an anonymous report never stores who made it: no reporter_id, no created_by, and the notification to the handlers is not
 *    created in the reporter's name. The reporter follows the case with a tracking code that is shown once; only its hash is kept;
 *  - only designated case handlers (hr_whistleblowing_handlers) read or work on reports, and only those of their organizations.
 *    Being an HRMS admin gives no access to the reports; admins only choose the handlers.
 */
export type TWbDeps = {
  wbRepo: mySqlWhistleblowingRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
}

const TERMINAL: TWbStatus[] = ['closed', 'dismissed']
const NEEDS_RESOLUTION: TWbStatus[] = ['resolved', 'closed', 'dismissed']
const CATEGORY_LABEL: Record<string, string> = {
  fraud: 'Fraud',
  corruption: 'Corruption or bribery',
  harassment: 'Harassment or abuse',
  safety: 'Health and safety',
  misconduct: 'Misconduct',
  data_misuse: 'Misuse of data',
  other: 'Other',
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** 12 characters shown as XXXX-XXXX-XXXX (about 60 bits, so it cannot be guessed) */
const makeTrackingCode = () => {
  const raw = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`
}
const normaliseCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
const hashCode = (code: string) => createHash('sha256').update(normaliseCode(code)).digest('hex')

const person = (e?: { id: number; code?: string | null; employee_name?: string | null } | null) => (e ? { id: e.id, code: e.code ?? null, name: e.employee_name ?? null } : null)

const reportOut = (r: HrWhistleblowingReport) => ({
  id: r.id,
  code: r.code,
  organization_id: r.organization_id,
  category: r.category,
  category_label: CATEGORY_LABEL[r.category] ?? r.category,
  subject: r.subject,
  status: r.status,
  priority: r.priority,
  is_anonymous: Boolean(r.is_anonymous),
  // never shown for an anonymous report (it is not stored either)
  reporter: r.is_anonymous ? null : person(r.reporter),
  assigned_to: person(r.assignee),
  incident_date: r.incident_date,
  created_at: r.get('created_at'),
  updated_at: r.get('updated_at'),
})

const actionOut = (a: HrWhistleblowingAction) => ({
  id: a.id,
  action_type: a.action_type,
  details: a.details,
  action_date: a.action_date,
  due_date: a.due_date,
  status: a.status,
  visible_to_reporter: Boolean(a.visible_to_reporter),
  performed_by: person(a.performer),
  created_at: a.get('created_at'),
})

/** the organizations whose reports the signed-in employee may work on; 403 when they are not a designated handler */
const handlerScope = async ({ wbRepo }: TWbDeps, actorId: number, transaction: Transaction) => {
  const organizationIds = await wbRepo.handlerOrganizationIds(actorId, transaction)
  if (!organizationIds.length) throw forbiddenError('Only designated whistleblowing case handlers can use this')
  return organizationIds
}

const loadReport = async (deps: TWbDeps, id: number, organizationIds: number[], transaction: Transaction) => {
  const report = await deps.wbRepo.findReport(id, organizationIds, transaction)
  if (!report) throw notFoundError('Whistleblowing report', id)
  return report
}

/** Is the signed-in employee a designated case handler (shows or hides the Cases tab) */
export const wbAccessUseCase = async ({ wbRepo }: TWbDeps, actorId: number, transaction: Transaction) => {
  const organizationIds = await wbRepo.handlerOrganizationIds(actorId, transaction)
  return { is_handler: organizationIds.length > 0, organization_ids: organizationIds }
}

export const wbSubmitUseCase = async (deps: TWbDeps, actorId: number, input: PostApiV1HrmsMyWhistleblowingReportsBody, transaction: Transaction) => {
  const { wbRepo } = deps
  const me = await wbRepo.findEmployee(actorId, transaction)
  if (!me?.emp_doc_sponsor_id) throw badRequestError('Your organization is not set', 'Ask HR to set your organization before you make a report')
  if (input.incident_date && dayjs(input.incident_date).isAfter(dayjs(), 'day')) throw badRequestError('The incident date cannot be in the future')
  const anonymous = Boolean(input.is_anonymous)
  const trackingCode = makeTrackingCode()
  const row = await wbRepo.createReport(
    {
      organization_id: me.emp_doc_sponsor_id,
      category: input.category,
      subject: input.subject.trim(),
      description: input.description.trim(),
      incident_date: input.incident_date || null,
      persons_involved: input.persons_involved?.trim() || null,
      is_anonymous: anonymous ? 1 : 0,
      reporter_id: anonymous ? null : actorId,
      tracking_hash: hashCode(trackingCode),
      status: 'received',
      priority: 'medium',
      is_active: 1,
      created_by: anonymous ? undefined : actorId,
    },
    transaction,
  )
  const code = `WB${String(row.id).padStart(6, '0')}`
  await row.update({ code }, { transaction })
  const handlers = await wbRepo.handlerIdsOf(me.emp_doc_sponsor_id, transaction)
  await sendHrNotification(
    {
      eventKey: 'whistleblowing.report.received',
      recipientIds: handlers,
      entityId: row.id,
      code,
      // the notification is not created in the reporter's name when the report is anonymous
      createdBy: anonymous ? (handlers[0] ?? actorId) : actorId,
      modulePath: '/self-services/whistleblowing?tab=cases',
      replacements: { '#Code': code, '#Category': CATEGORY_LABEL[input.category] ?? input.category },
    },
    deps.notificationRepo,
    transaction,
  )
  return { id: row.id, code, is_anonymous: anonymous, tracking_code: trackingCode }
}

/** the reports the employee made under their own name (an anonymous one is not linked to anybody) */
export const wbMyReportsUseCase = async ({ wbRepo }: TWbDeps, actorId: number, transaction: Transaction) =>
  (await wbRepo.reportsOfReporter(actorId, transaction)).map((r) => ({
    id: r.id,
    code: r.code,
    category: r.category,
    category_label: CATEGORY_LABEL[r.category] ?? r.category,
    subject: r.subject,
    status: r.status,
    created_at: r.get('created_at'),
  }))

/** follow a report with its tracking code: status and the updates the handlers chose to share, nothing else */
export const wbTrackUseCase = async ({ wbRepo }: TWbDeps, input: PostApiV1HrmsMyWhistleblowingTrackBody, transaction: Transaction) => {
  const normalised = normaliseCode(input.tracking_code)
  const report = normalised.length === 12 ? await wbRepo.findReportByTracking(hashCode(normalised), transaction) : null
  if (!report) throw notFoundError('Report', 0)
  const updates = await wbRepo.actionsOf(report.id, true, transaction)
  return {
    code: report.code,
    category: report.category,
    category_label: CATEGORY_LABEL[report.category] ?? report.category,
    subject: report.subject,
    status: report.status,
    submitted_at: report.get('created_at'),
    updated_at: report.get('updated_at') ?? report.get('created_at'),
    updates: updates.map((a) => ({ id: a.id, action_type: a.action_type, details: a.details, status: a.status, date: a.action_date ?? dayjs(a.get('created_at')).format('YYYY-MM-DD') })),
  }
}

export const wbSummaryUseCase = async (deps: TWbDeps, actorId: number, transaction: Transaction) => {
  const organizationIds = await handlerScope(deps, actorId, transaction)
  const totals = await deps.wbRepo.statusTotals(organizationIds, transaction)
  const byStatus: Record<string, number> = {}
  for (const t of totals) byStatus[t.status] = Number(t.n)
  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0)
  const closed = (byStatus.closed ?? 0) + (byStatus.dismissed ?? 0)
  return { total, open: total - closed, by_status: byStatus }
}

export const wbReportListUseCase = async (
  deps: TWbDeps,
  actorId: number,
  query: { page: number; pageSize: number; search?: string; status?: string; category?: string; priority?: string },
  transaction: Transaction,
) => {
  const organizationIds = await handlerScope(deps, actorId, transaction)
  const { rows, count } = await deps.wbRepo.reportPage({ ...query, organizationIds }, transaction)
  return { rows: rows.map(reportOut), count }
}

export const wbReportGetUseCase = async (deps: TWbDeps, actorId: number, id: number, transaction: Transaction) => {
  const organizationIds = await handlerScope(deps, actorId, transaction)
  const report = await loadReport(deps, id, organizationIds, transaction)
  const actions = await deps.wbRepo.actionsOf(report.id, false, transaction)
  return { ...reportOut(report), description: report.description, persons_involved: report.persons_involved, resolution: report.resolution, closed_at: report.closed_at, actions: actions.map(actionOut) }
}

export const wbReportUpdateUseCase = async (deps: TWbDeps, actorId: number, id: number, input: PutApiV1HrmsWhistleblowingReportsIdBody, transaction: Transaction) => {
  const organizationIds = await handlerScope(deps, actorId, transaction)
  const report = await loadReport(deps, id, organizationIds, transaction)
  if (TERMINAL.includes(report.status)) throw conflictError('A closed or dismissed report cannot be changed')
  const patch: Partial<HrWhistleblowingReport> = { updated_by: actorId }
  if (input.priority) patch.priority = input.priority
  if (input.resolution !== undefined) patch.resolution = input.resolution?.trim() || null
  let newAssignee: number | null = null
  if (input.assigned_to !== undefined) {
    if (input.assigned_to !== null) {
      const assigneeScope = await deps.wbRepo.handlerOrganizationIds(input.assigned_to, transaction)
      if (!report.organization_id || !assigneeScope.includes(report.organization_id)) throw badRequestError('Choose a designated case handler of this organization')
      if (input.assigned_to !== report.assigned_to) newAssignee = input.assigned_to
    }
    patch.assigned_to = input.assigned_to
  }
  if (input.status) {
    if (input.status === 'received' && report.status !== 'received') throw badRequestError('A report that was taken up cannot go back to received')
    patch.status = input.status
    if (NEEDS_RESOLUTION.includes(input.status) && !(patch.resolution ?? report.resolution)) throw badRequestError('Write the resolution', 'A resolution is needed to resolve, close or dismiss a report')
    if (TERMINAL.includes(input.status)) patch.closed_at = new Date()
  }
  await report.update(patch, { transaction })
  if (newAssignee) {
    await sendHrNotification(
      {
        eventKey: 'whistleblowing.report.assigned',
        recipientIds: [newAssignee],
        entityId: report.id,
        code: report.code,
        createdBy: actorId,
        modulePath: '/self-services/whistleblowing?tab=cases',
        replacements: { '#Code': report.code ?? '', '#Category': CATEGORY_LABEL[report.category] ?? report.category },
      },
      deps.notificationRepo,
      transaction,
    )
  }
  return wbReportGetUseCase(deps, actorId, id, transaction)
}

export const wbActionAddUseCase = async (deps: TWbDeps, actorId: number, reportId: number, input: PostApiV1HrmsWhistleblowingReportsIdActionsBody, transaction: Transaction) => {
  const organizationIds = await handlerScope(deps, actorId, transaction)
  const report = await loadReport(deps, reportId, organizationIds, transaction)
  if (TERMINAL.includes(report.status)) throw conflictError('A closed or dismissed report cannot get new steps')
  if (input.due_date && input.action_date && input.due_date < input.action_date) throw badRequestError('The follow-up date cannot be before the date of the step')
  await deps.wbRepo.createAction(
    {
      report_id: report.id,
      action_type: input.action_type,
      details: input.details.trim(),
      action_date: input.action_date || null,
      due_date: input.due_date || null,
      status: input.action_type === 'corrective_action' ? 'open' : 'completed',
      visible_to_reporter: input.visible_to_reporter ? 1 : 0,
      performed_by: actorId,
      is_active: 1,
      created_by: actorId,
    },
    transaction,
  )
  // the first step means the report is being looked at
  if (report.status === 'received') await report.update({ status: 'under_review', updated_by: actorId }, { transaction })
  return wbReportGetUseCase(deps, actorId, reportId, transaction)
}

export const wbActionUpdateUseCase = async (deps: TWbDeps, actorId: number, id: number, input: PutApiV1HrmsWhistleblowingActionsIdBody, transaction: Transaction) => {
  const organizationIds = await handlerScope(deps, actorId, transaction)
  const action = await deps.wbRepo.findAction(id, transaction)
  if (!action) throw notFoundError('Timeline step', id)
  const report = await loadReport(deps, action.report_id, organizationIds, transaction)
  if (TERMINAL.includes(report.status)) throw conflictError('A closed or dismissed report cannot be changed')
  const patch: Partial<HrWhistleblowingAction> = { updated_by: actorId }
  if (input.status) patch.status = input.status
  if (input.details !== undefined) patch.details = input.details.trim()
  if (input.due_date !== undefined) patch.due_date = input.due_date || null
  if (input.visible_to_reporter !== undefined) patch.visible_to_reporter = input.visible_to_reporter ? 1 : 0
  await action.update(patch, { transaction })
  return wbReportGetUseCase(deps, actorId, report.id, transaction)
}

/* ---- designated case handlers: chosen by HRMS admins (limited to their organizations), who do not read the reports themselves ---- */

const handlerOut = (h: { id: number; employee_id: number; organization_id: number | null; employee?: { id: number; code?: string | null; employee_name?: string | null } | null; get: (key: string) => unknown }) => ({
  id: h.id,
  employee: person(h.employee),
  organization_id: h.organization_id,
  created_at: h.get('created_at'),
})

export const wbHandlerListUseCase = async ({ wbRepo }: TWbDeps, query: GetApiV1HrmsWhistleblowingHandlersParams, transaction: Transaction) => {
  const { rows, count } = await wbRepo.handlerPage(Number(query.page) || 1, Number(query.pageSize) || 10, transaction)
  return { rows: rows.map(handlerOut), count }
}

export const wbHandlerAddUseCase = async ({ wbRepo }: TWbDeps, input: PostApiV1HrmsWhistleblowingHandlersBody, actorId: number, transaction: Transaction) => {
  const employee = await wbRepo.findEmployee(input.employee_id, transaction)
  if (!employee || !employee.is_active) throw notFoundError('Employee', input.employee_id)
  const organizationId = chooseOrganization(input.organization_id)
  if (!organizationId) throw badRequestError('Choose the organization')
  if (await wbRepo.findHandlerRow(employee.id, organizationId, transaction)) throw conflictError('This employee already handles the reports of this organization')
  const row = await wbRepo.createHandler({ employee_id: employee.id, organization_id: organizationId, is_active: 1, created_by: actorId }, transaction)
  const saved = await wbRepo.findHandler(row.id, transaction)
  return handlerOut(saved ?? row)
}

export const wbHandlerRemoveUseCase = async ({ wbRepo }: TWbDeps, id: number, actorId: number, transaction: Transaction) => {
  const row = await wbRepo.findHandler(id, transaction)
  if (!row) throw notFoundError('Case handler', id)
  await row.update({ is_active: 2, updated_by: actorId }, { transaction })
  return { id }
}
