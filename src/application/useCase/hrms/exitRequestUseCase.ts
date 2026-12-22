import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlExitRequestRepoPort, TExitStatus } from '@/application/port/mysql/hrms/mySqlExitRequestRepoPort'
import { mySqlApprovalRequestRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import {
  approveStep,
  cancelApproval,
  declineStep,
  describeApprovalStatus,
  getApprovalDetails,
  nudgeApprover,
  startApproval,
  TApprovalOutcome,
} from '@/application/useCase/hrms/approvalEngine'
import { sendHrNotification } from '@/application/useCase/hrms/hrNotificationUseCase'
import { generateExitActivities } from '@/application/useCase/hrms/exitActivityGenerator'
import { issueCertificateOnExitUseCase } from '@/application/useCase/hrms/exitRecordUseCase'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'

export type TExitDeps = {
  exitRepo: mySqlExitRequestRepoPort<Transaction>
  approvalRepo: mySqlApprovalRequestRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
}

export const EXIT_ENTITY = 'exit_request'
export const EXIT_MODULE_CODE = 'hrms.exit.request'
const EXIT_FRONT_URL = '/hrms/exit/requests/view?id='

export const EXIT_EVENTS = {
  approvalPending: 'exit.request.approval_pending',
  nudge: 'exit.request.nudge',
  approved: 'exit.request.approved',
  declined: 'exit.request.declined',
  cancelled: 'exit.request.cancelled',
  lastWorkingDayChanged: 'exit.request.last_working_day_changed',
} as const

/** requests still being processed: they block a new request and can be changed */
const OPEN_STATUSES: TExitStatus[] = ['pending', 'approved', 'ongoing']
/** Exit requests page: everything that has not become an exit yet */
const REQUEST_LIST_STATUSES: TExitStatus[] = ['pending', 'approved', 'declined', 'cancelled']

const STATUS_LABELS: Record<TExitStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
  ongoing: 'Scheduled exit',
  exited: 'Exited',
  reinstated: 'Reinstated',
}

const today = () => dayjs().format('YYYY-MM-DD')

const httpError = (statusCode: number, tag: string) => new HttpError({ statusCode, message: { tag }, description: tag })
const badRequest = (tag: string) => httpError(StatusCodes.BAD_REQUEST, tag)

const ensureRequest = async (id: number, deps: TExitDeps, transaction: Transaction) => {
  const request = Number.isInteger(id) && id > 0 ? await deps.exitRepo.getById(id, transaction) : null
  if (!request) throw httpError(StatusCodes.NOT_FOUND, 'Exit request not found')
  return request
}

const ensureOpen = (request: ExitRequest, action: string) => {
  if (!OPEN_STATUSES.includes(request.status)) {
    throw badRequest(`A ${STATUS_LABELS[request.status].toLowerCase()} exit request cannot be ${action}`)
  }
}

/** "3 months", "2 years 1 month" from the join date to the last day of work */
export const timeInCompany = (joinDate?: string | Date | null, until?: string | Date | null) => {
  if (!joinDate) return null
  const months = Math.max(0, dayjs(until ?? undefined).diff(dayjs(joinDate), 'month'))
  const years = Math.floor(months / 12)
  const rest = months % 12
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? '' : 's'}` : '')
  return [part(years, 'year'), part(rest, 'month')].filter(Boolean).join(' ') || 'Less than a month'
}

/** profile card of the exiting employee */
const employeeProfile = (employee: Employee | undefined | null, lastWorkingDay?: string | null) =>
  employee
    ? {
        id: employee.id,
        code: employee.code,
        employee_name: employee.employee_name,
        designation: employee.empDesignation?.name ?? null,
        department: employee.empDepartment?.name ?? null,
        paygrade: employee.empDesignation?.name ?? null,
        email: employee.emp_comm_business_email || employee.emp_comm_personal_email || null,
        line_manager: employee.empSupervisorName?.employee_name ?? null,
        join_date: employee.emp_join_date ?? null,
        contract_end_date: employee.contract_end_date ?? null,
        time_in_company: timeInCompany(employee.emp_join_date, lastWorkingDay),
      }
    : null

/** status text: current approval step while pending ("Pending People Manager (Jane Doe)"), otherwise the status */
const statusTexts = (request: ExitRequest, approval: ApprovalRequest | null | undefined) => {
  const described = describeApprovalStatus(request.status === 'pending' ? approval : null)
  if (described.status_text) return described
  const label = request.status === 'pending' ? 'Pending HR approval' : STATUS_LABELS[request.status]
  return { ...described, status_text: label, status_detail: label.toUpperCase() }
}

const serialize = (request: ExitRequest, approval?: ApprovalRequest | null) => ({
  id: request.id,
  code: request.code,
  request_date: request.request_date,
  last_working_day: request.last_working_day,
  notice_period_days: request.notice_period_days,
  status: request.status,
  ...statusTexts(request, approval),
  source: request.source,
  initiator_type: request.initiator_type,
  initiator: request.initiator ? { id: request.initiator.id, code: request.initiator.code, employee_name: request.initiator.employee_name } : null,
  exit_mode: request.exit_mode ? { id: request.exit_mode.id, name: request.exit_mode.name } : null,
  employee: employeeProfile(request.employee, request.last_working_day),
  exited_at: request.exited_at,
  cancelled_at: request.cancelled_at,
  created_at: (request as unknown as { created_at?: Date }).created_at ?? null,
})

export const notifyExit = async (
  eventKey: string,
  recipientIds: (number | null | undefined)[],
  request: ExitRequest,
  actorId: number,
  deps: TExitDeps,
  transaction: Transaction,
) => {
  const actor = (await deps.approvalRepo.getEmployeeNames([actorId], transaction))[0]
  await sendHrNotification(
    {
      eventKey,
      recipientIds,
      entityId: request.id,
      code: request.code,
      subjectName: request.employee?.employee_name,
      modulePath: `${EXIT_FRONT_URL}${request.id}`,
      createdBy: actorId,
      replacements: {
        '#EmployeeName': request.employee?.employee_name,
        '#UserName': actor?.employee_name,
        '#ExitMode': request.exit_mode?.name,
        '#LastWorkingDay': dayjs(request.last_working_day).format('DD MMM YYYY'),
      },
    },
    deps.notificationRepo,
    transaction,
  )
}

/** the employee leaves: inactive from the last day of work; a future last day makes it a scheduled exit */
const exitNowOrSchedule = async (request: ExitRequest, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  if (request.last_working_day > today()) {
    await deps.exitRepo.update(request.id, { status: 'ongoing', updated_by: actorId }, transaction)
    return 'ongoing' as const
  }
  await deps.exitRepo.update(request.id, { status: 'exited', exited_at: new Date(), updated_by: actorId }, transaction)
  await deps.exitRepo.deactivateEmployee(request.employee_id, request.exit_mode_id, request.last_working_day, actorId, transaction)
  await issueCertificateOnExitUseCase(request, actorId, transaction)
  return 'exited' as const
}

export const applyOutcome = async (request: ExitRequest, outcome: TApprovalOutcome, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  if (outcome.status === 'approved') {
    await deps.exitRepo.update(request.id, { status: 'approved', updated_by: actorId }, transaction)
    await generateExitActivities(request, actorId, transaction)
    await notifyExit(EXIT_EVENTS.approved, [request.employee_id, request.initiator_id], request, actorId, deps, transaction)
  } else if (outcome.status === 'declined') {
    await deps.exitRepo.update(request.id, { status: 'declined', updated_by: actorId }, transaction)
    await notifyExit(EXIT_EVENTS.declined, [request.employee_id, request.initiator_id], request, actorId, deps, transaction)
  } else if (outcome.status === 'pending') {
    await notifyExit(EXIT_EVENTS.approvalPending, outcome.notifyIds, request, actorId, deps, transaction)
  }
}

export type TExitRequestCreateInput = {
  employee_id: number
  exit_mode_id: number
  last_working_day: string
  request_date?: string
  notice_period_days?: number | null
  reason_ids?: number[]
  custom_reason?: string | null
  exit_comment?: string | null
  resignation_letter_text?: string | null
  /** HR exits the employee straight away (Process employee exit): no approval */
  process_exit?: boolean
}

/**
 * HR raises an exit request for an employee. The exit policy of the exit mode decides the approval:
 * the administrator initiator's workflow, by-pass, or (no policy) a direct HR decision on the request page.
 */
export const exitRequestCreateUseCase = async (input: TExitRequestCreateInput, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  const employee = await deps.exitRepo.getEmployee(input.employee_id, transaction)
  if (!employee || !employee.is_active) throw badRequest('Employee not found or already exited')
  if (await deps.exitRepo.findOpenForEmployee(input.employee_id, transaction)) {
    throw httpError(StatusCodes.CONFLICT, 'The employee already has an exit request in progress')
  }
  const modes = await deps.exitRepo.listExitModes(transaction)
  if (!modes.some((m) => m.id === input.exit_mode_id)) throw badRequest('Exit mode not found')
  const reasonIds = [...new Set(input.reason_ids ?? [])]
  if (reasonIds.length) {
    const reasons = new Set((await deps.exitRepo.listExitReasons(transaction)).map((r) => r.id))
    const invalid = reasonIds.filter((id) => !reasons.has(id))
    if (invalid.length) throw badRequest(`Invalid exit reason id(s): ${invalid.join(', ')}`)
  }

  const policy = await deps.exitRepo.findExitPolicy(input.exit_mode_id, transaction, employee.emp_designation_id)
  const initiator = policy?.policy?.hr_exit_policy_initiators?.find((i) => i.initiator_type === 'administrator')
  const created = await deps.exitRepo.create(
    {
      employee_id: input.employee_id,
      initiator_id: actorId,
      initiator_type: 'administrator',
      exit_mode_id: input.exit_mode_id,
      policy_id: policy?.policy_id ?? null,
      request_date: input.request_date ?? today(),
      last_working_day: input.last_working_day,
      notice_period_days: input.notice_period_days ?? null,
      exit_comment: input.exit_comment?.trim() || null,
      resignation_letter_text: input.resignation_letter_text?.trim() || null,
      custom_reason: input.custom_reason?.trim() || null,
      status: 'pending',
      source: input.process_exit ? 'admin_exit' : 'request',
      created_by: actorId,
    },
    transaction,
  )
  await deps.exitRepo.update(created.id, { code: `EXR-${String(created.id).padStart(5, '0')}` }, transaction)
  await deps.exitRepo.setReasons(created.id, reasonIds, transaction)
  const request = await ensureRequest(created.id, deps, transaction)

  if (input.process_exit) {
    await deps.exitRepo.update(request.id, { status: 'approved', updated_by: actorId }, transaction)
    return { success: true, id: request.id, status: await exitNowOrSchedule(request, actorId, deps, transaction) }
  }
  if (initiator?.bypass_approval) {
    await deps.exitRepo.update(request.id, { status: 'approved', updated_by: actorId }, transaction)
    await generateExitActivities(request, actorId, transaction)
    return { success: true, id: request.id, status: 'approved' }
  }
  if (initiator?.approval_workflow_id) {
    const outcome = await startApproval(
      {
        moduleCode: EXIT_MODULE_CODE,
        entityType: EXIT_ENTITY,
        entityId: request.id,
        workflowId: initiator.approval_workflow_id,
        policyId: policy?.policy_id ?? null,
        requesterId: request.employee_id,
        initiatedBy: actorId,
      },
      deps.approvalRepo,
      transaction,
    )
    await applyOutcome(request, outcome, actorId, deps, transaction)
    return { success: true, id: request.id, status: outcome.status }
  }
  return { success: true, id: request.id, status: 'pending' }
}

export const exitRequestListUseCase = async (
  query: { page: number; pageSize: number; search?: string; status?: string; scope?: string },
  deps: TExitDeps,
  transaction: Transaction,
) => {
  const scheduled = query.scope === 'scheduled'
  const statuses = scheduled
    ? (['ongoing'] as TExitStatus[])
    : query.status && REQUEST_LIST_STATUSES.includes(query.status as TExitStatus)
      ? [query.status as TExitStatus]
      : REQUEST_LIST_STATUSES
  const result = await deps.exitRepo.list({ page: query.page, pageSize: query.pageSize, search: query.search, statuses }, transaction)
  const approvals = new Map(
    (await deps.approvalRepo.getCurrentForEntities(EXIT_ENTITY, result.rows.map((r) => r.id), transaction)).map((a) => [a.entity_id, a]),
  )
  return { count: result.count, rows: result.rows.map((r) => serialize(r, approvals.get(r.id))) }
}

/** Exit completion: the employee's final settlement and the Certificate of Service of this exit, when they exist */
const exitCompletionLinks = async (request: ExitRequest, deps: TExitDeps, transaction: Transaction) => {
  const settlement = await deps.exitRepo.findFinalSettlement(request.employee_id, transaction)
  return {
    final_settlement: settlement ? { id: settlement.id } : null,
    certificate_letter_id: request.certificate_letter_id ?? null,
  }
}

export const getExitRequestUseCase = async (id: number, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  const request = await ensureRequest(id, deps, transaction)
  const approval = await deps.approvalRepo.getCurrent(EXIT_ENTITY, id, transaction)
  const pendingStep = approval?.status === 'pending' ? approval.approval_request_steps?.find((s) => s.step_order === approval.current_step_order) : null
  return {
    ...serialize(request, approval),
    ...(await exitCompletionLinks(request, deps, transaction)),
    exit_comment: request.exit_comment,
    resignation_letter_text: request.resignation_letter_text,
    custom_reason: request.custom_reason,
    reasons: (request.exit_request_reasons ?? []).map((r) => r.exit_reason?.name).filter(Boolean),
    cancelled_by: request.cancelled_by_ref ? { id: request.cancelled_by_ref.id, employee_name: request.cancelled_by_ref.employee_name } : null,
    change_logs: request.exit_request_change_logs ?? [],
    approval: await getApprovalDetails({ entityType: EXIT_ENTITY, entityId: id }, deps.approvalRepo, transaction),
    /** decision is taken through the approval workflow, or directly by HR when the policy has no workflow */
    decision_mode: request.status !== 'pending' ? null : pendingStep ? 'workflow' : 'hr',
    can_decide: request.status === 'pending' && (!pendingStep || pendingStep.approver_id === actorId || !pendingStep.approver_id),
  }
}

export const exitRequestDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  deps: TExitDeps,
  transaction: Transaction,
) => {
  const request = await ensureRequest(id, deps, transaction)
  if (request.status !== 'pending') throw badRequest('Only a pending exit request can be approved or declined')
  const approval = await deps.approvalRepo.getCurrent(EXIT_ENTITY, id, transaction)
  if (approval?.status === 'pending') {
    const entity = { entityType: EXIT_ENTITY, entityId: id, actorId, comment: input.comment }
    const outcome = input.decision === 'approve' ? await approveStep(entity, deps.approvalRepo, transaction) : await declineStep(entity, deps.approvalRepo, transaction)
    await applyOutcome(request, outcome, actorId, deps, transaction)
    return { success: true, status: outcome.status === 'pending' ? 'pending' : outcome.status }
  }
  if (input.decision === 'decline' && !input.comment?.trim()) throw badRequest('Give a reason for declining the request')
  const status = input.decision === 'approve' ? 'approved' : 'declined'
  await applyOutcome(request, { approvalRequestId: 0, status, currentStep: null, notifyIds: [] }, actorId, deps, transaction)
  return { success: true, status }
}

export const exitRequestNudgeUseCase = async (id: number, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  const request = await ensureRequest(id, deps, transaction)
  if (request.status !== 'pending') throw badRequest('Only a pending exit request has an approver to nudge')
  const approval = await deps.approvalRepo.getCurrent(EXIT_ENTITY, id, transaction)
  if (approval?.status !== 'pending') throw badRequest('This request is waiting for an HR decision, there is no approver to nudge')
  const result = await nudgeApprover({ entityType: EXIT_ENTITY, entityId: id, actorId }, deps.approvalRepo, transaction)
  await notifyExit(EXIT_EVENTS.nudge, result.notifyIds, request, actorId, deps, transaction)
  return { success: true, step_label: result.stepLabel, notified: result.notifyIds.length }
}

export const exitRequestLastWorkingDayUseCase = async (
  id: number,
  input: { last_working_day: string; reason?: string | null },
  actorId: number,
  deps: TExitDeps,
  transaction: Transaction,
) => {
  const request = await ensureRequest(id, deps, transaction)
  ensureOpen(request, 'changed')
  if (input.last_working_day === request.last_working_day) throw badRequest('The last day of work is unchanged')
  await deps.exitRepo.addChangeLog(
    {
      exit_request_id: id,
      change_type: 'last_working_day',
      old_value: request.last_working_day,
      new_value: input.last_working_day,
      reason: input.reason?.trim() || null,
      created_by: actorId,
    },
    transaction,
  )
  await deps.exitRepo.update(id, { last_working_day: input.last_working_day, updated_by: actorId }, transaction)
  const updated = await ensureRequest(id, deps, transaction)
  // a scheduled exit moved to today or earlier is finalised now
  if (updated.status === 'ongoing' && updated.last_working_day <= today()) await exitNowOrSchedule(updated, actorId, deps, transaction)
  await notifyExit(EXIT_EVENTS.lastWorkingDayChanged, [request.employee_id], updated, actorId, deps, transaction)
  return { success: true }
}

export const exitRequestCancelUseCase = async (id: number, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  const request = await ensureRequest(id, deps, transaction)
  ensureOpen(request, 'cancelled')
  await cancelApproval({ entityType: EXIT_ENTITY, entityId: id, actorId }, deps.approvalRepo, transaction)
  await deps.exitRepo.update(id, { status: 'cancelled', cancelled_by: actorId, cancelled_at: new Date(), updated_by: actorId }, transaction)
  await notifyExit(EXIT_EVENTS.cancelled, [request.employee_id], request, actorId, deps, transaction)
  return { success: true }
}

/** Exit employee: HR exits the employee (a pending approval is closed); a future last day schedules the exit */
export const exitEmployeeUseCase = async (
  id: number,
  input: { last_working_day?: string | null },
  actorId: number,
  deps: TExitDeps,
  transaction: Transaction,
) => {
  const request = await ensureRequest(id, deps, transaction)
  if (!['pending', 'approved'].includes(request.status)) throw badRequest('Only a pending or approved exit request can be processed')
  await cancelApproval({ entityType: EXIT_ENTITY, entityId: id, actorId }, deps.approvalRepo, transaction)
  if (input.last_working_day && input.last_working_day !== request.last_working_day) {
    await deps.exitRepo.addChangeLog(
      {
        exit_request_id: id,
        change_type: 'last_working_day',
        old_value: request.last_working_day,
        new_value: input.last_working_day,
        reason: 'Set when the employee was exited',
        created_by: actorId,
      },
      transaction,
    )
    await deps.exitRepo.update(id, { last_working_day: input.last_working_day }, transaction)
  }
  await deps.exitRepo.update(id, { status: 'approved', updated_by: actorId }, transaction)
  const updated = await ensureRequest(id, deps, transaction)
  return { success: true, status: await exitNowOrSchedule(updated, actorId, deps, transaction) }
}

/** daily job: scheduled exits whose last day of work has passed become exits */
export const processDueExitsUseCase = async (deps: TExitDeps, transaction: Transaction, actorId?: number) => {
  const due = await deps.exitRepo.listDueExits(today(), transaction)
  for (const request of due) {
    await deps.exitRepo.update(request.id, { status: 'exited', exited_at: new Date() }, transaction)
    await deps.exitRepo.deactivateEmployee(request.employee_id, request.exit_mode_id, request.last_working_day, actorId ?? request.initiator_id, transaction)
    await issueCertificateOnExitUseCase(request, actorId ?? request.initiator_id, transaction)
  }
  return { exited: due.length }
}

/** Overview: exit request status counts and attrition rate (exits in the period / active employees) */
export const exitOverviewUseCase = async (query: { from?: string; to?: string }, deps: TExitDeps, transaction: Transaction) => {
  const counts = await deps.exitRepo.countByStatus(query.from, query.to, transaction)
  const countOf = (statuses: TExitStatus[]) => counts.filter((c) => statuses.includes(c.status)).reduce((sum, c) => sum + c.total, 0)
  const activeEmployees = await deps.exitRepo.countActiveEmployees(transaction)
  const exitedEmployees = await deps.exitRepo.countExitedEmployees(query.from, query.to, transaction)
  return {
    requests: {
      approved: countOf(['approved', 'ongoing', 'exited']),
      pending: countOf(['pending']),
      declined: countOf(['declined']),
      cancelled: countOf(['cancelled']),
    },
    attrition: {
      total_employees: activeEmployees,
      exited_employees: exitedEmployees,
      rate: activeEmployees ? Math.round((exitedEmployees / activeEmployees) * 1000) / 10 : 0,
    },
  }
}

/** Exit history: employees who left, with the exit request details when the exit went through Exit Management */
export const exitHistoryUseCase = async (
  query: { page: number; pageSize: number; search?: string; from?: string; to?: string },
  deps: TExitDeps,
  transaction: Transaction,
) => {
  const result = await deps.exitRepo.listExitedEmployees(query, transaction)
  const requests = await deps.exitRepo.findExitedRequests(result.rows.map((e) => e.id), transaction)
  return {
    count: result.count,
    rows: result.rows.map((employee) => {
      const request = requests.find((r) => r.employee_id === employee.id)
      const settlementDate = employee.final_settlement_date ? dayjs(employee.final_settlement_date).format('YYYY-MM-DD') : null
      const lastDay = request?.last_working_day ?? settlementDate
      const profile = employeeProfile(employee, lastDay)
      return {
        // without a known last day the time in company cannot be worked out
        employee: profile && !lastDay ? { ...profile, time_in_company: null } : profile,
        exit_request_id: request?.id ?? null,
        last_working_day: lastDay,
        exit_mode: request?.exit_mode?.name ?? employee.separationMaster?.name ?? null,
      }
    }),
  }
}

/** Expiring contracts: active employees whose contract ends within the next days (default 30) */
export const expiringContractsUseCase = async (
  query: { page: number; pageSize: number; search?: string; days?: number },
  deps: TExitDeps,
  transaction: Transaction,
) => {
  const from = today()
  const to = dayjs().add(query.days ?? 30, 'day').format('YYYY-MM-DD')
  const result = await deps.exitRepo.listExpiringContracts({ ...query, from, to }, transaction)
  return { count: result.count, from, to, rows: result.rows.map((employee) => employeeProfile(employee, employee.contract_end_date)) }
}

const amount = (value: unknown) => {
  const n = Number(value)
  return Number.isFinite(n) && n !== 0 ? Math.round(n * 100) / 100 : null
}

const subtotal = (lines: { amount: number | null }[]) =>
  lines.some((l) => l.amount !== null) ? Math.round(lines.reduce((sum, l) => sum + (l.amount ?? 0), 0) * 100) / 100 : null

/**
 * Exit benefits and indebtedness. Uses the employee's final settlement when one exists; otherwise the
 * payment in lieu of notice is estimated from the basic salary (basic / 30 per day of notice not served).
 */
export const exitFinancialStatementUseCase = async (id: number, deps: TExitDeps, transaction: Transaction) => {
  const request = await ensureRequest(id, deps, transaction)
  const settlement = await deps.exitRepo.findFinalSettlement(request.employee_id, transaction)
  let payments: { label: string; amount: number | null }[] = []
  let deductions: { label: string; amount: number | null; note?: string }[] = []

  if (settlement) {
    payments = [
      { label: 'Basic salary', amount: amount(settlement.basic) },
      { label: 'Allowances', amount: amount(settlement.total_allowance) },
      { label: 'Leave pay', amount: amount(settlement.total_leave_pay) },
      { label: 'Indemnity pay', amount: amount(settlement.indemnity_pay) },
      { label: 'Bonus', amount: amount(settlement.bonus) },
    ].filter((l) => l.amount !== null)
    deductions = [
      { label: 'PAYE', amount: amount(settlement.emp_paye) },
      { label: 'NSSF', amount: amount(settlement.emp_nssf) },
      { label: 'SHIF', amount: amount(settlement.emp_shif) },
      { label: 'Housing levy', amount: amount(settlement.emp_housig) },
      { label: 'Pension', amount: amount(settlement.emp_pension) },
      { label: 'Loans', amount: amount(settlement.loans) },
      { label: 'Advance', amount: amount(settlement.advance) },
      { label: 'Other deductions', amount: amount(settlement.other_deduction) },
      { label: 'Recruitment expenses', amount: amount(settlement.recruitment_expenses) },
    ].filter((l) => l.amount !== null)
  } else {
    const noticeServed = Math.max(0, dayjs(request.last_working_day).diff(dayjs(request.request_date), 'day'))
    const shortfall = request.notice_period_days ? Math.max(0, request.notice_period_days - noticeServed) : null
    const dailyRate = Number(request.employee?.emp_basic_salary) / 30
    deductions = [
      {
        label: 'Payment in lieu of notice',
        amount: shortfall && Number.isFinite(dailyRate) && dailyRate > 0 ? Math.round(shortfall * dailyRate * 100) / 100 : null,
        note:
          shortfall === null
            ? 'Notice period not set on the request'
            : shortfall
              ? `${shortfall} day(s) of notice not served`
              : 'Notice period served in full',
      },
    ]
  }

  const paymentTotal = subtotal(payments)
  const deductionTotal = subtotal(deductions)
  return {
    source: settlement ? 'final_settlement' : 'estimate',
    payments,
    payment_subtotal: paymentTotal,
    deductions,
    deduction_subtotal: deductionTotal,
    total: paymentTotal === null && deductionTotal === null ? null : Math.round(((paymentTotal ?? 0) - (deductionTotal ?? 0)) * 100) / 100,
  }
}

export const exitMastersUseCase = async (deps: TExitDeps, transaction: Transaction) => ({
  exit_modes: await deps.exitRepo.listExitModes(transaction),
  exit_reasons: await deps.exitRepo.listExitReasons(transaction),
})
