import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { logger } from '@/infrastructure/helpers/logger'
import {
  mySqlApprovalRequestRepoPort,
  TApprovalEmployee,
  TApprovalStepCreate,
} from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import { badRequestError, forbiddenError, notFoundError } from './leaveCommon'

/**
 * B104 approval runtime shared by every HRMS module.
 * One approval_requests row per approval cycle of a business record (module + entity_type + entity_id);
 * the workflow steps are copied into approval_request_steps when the cycle starts, so later workflow edits
 * do not change running approvals. Module specific side effects (balances, statuses, notifications)
 * are applied by the calling use case from the returned outcome.
 */

type TApprovalRepo = mySqlApprovalRequestRepoPort<Transaction>

export type TApprovalEntity = { entityType: string; entityId: number }

export type TApprovalCurrentStep = {
  id: number
  step_order: number
  step_label: string | null
  approver_id: number | null
  candidate_ids: number[]
}

export type TApprovalOutcome = {
  approvalRequestId: number
  status: ApprovalRequest['status']
  currentStep: TApprovalCurrentStep | null
  /** Employees to notify about the step now awaiting action */
  notifyIds: number[]
}

export type TStartApprovalInput = TApprovalEntity & {
  moduleCode: string
  workflowId: number
  policyId?: number | null
  requesterId: number
  initiatedBy: number
}

const REPORTING_LINE_LABELS: Record<NonNullable<ApprovalWorkflowStep['reporting_line_type']>, string> = {
  line_manager: 'Line Manager',
  hod: 'Head of Department',
  partner: 'Partner',
  director: 'Director',
  ceo: 'CEO',
}

// PENDING CONFIRMATION: partner / director / CEO approvers are resolved from the designation name
const REPORTING_LINE_DESIGNATIONS: Record<'partner' | 'director' | 'ceo', string[]> = {
  partner: ['%Partner%'],
  director: ['%Director%'],
  ceo: ['%CEO%', '%Chief Executive%'],
}

const today = () => dayjs().format('YYYY-MM-DD')

const unique = (ids: (number | null | undefined)[]) => [...new Set(ids.filter((id): id is number => Boolean(id)))]

export const stepLabel = (step: ApprovalWorkflowStep) => {
  if (step.approver_type === 'reporting_line' && step.reporting_line_type) return REPORTING_LINE_LABELS[step.reporting_line_type]
  if (step.approver_type === 'employee') return step.employee?.employee_name ?? 'Approver'
  return step.job_role?.name ?? step.designation?.name ?? step.department?.name ?? 'Admin'
}

/** Employees who can approve the workflow step for the requester (the requester never approves their own request) */
const resolveStepApprovers = async (
  step: ApprovalWorkflowStep,
  requester: TApprovalEmployee,
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<number[]> => {
  let ids: number[] = []
  if (step.approver_type === 'employee') {
    ids = [step.employee_id ?? 0]
  } else if (step.approver_type === 'admin_role') {
    ids = await repo.findEmployeesByRole(
      { department_id: step.department_id, designation_id: step.designation_id, job_role_id: step.job_role_id },
      transaction,
    )
    // a role step is approved by the requester's own organization
    if (requester.organization_id) ids = await repo.filterEmployeeIdsByOrganization(ids, requester.organization_id, transaction)
  } else if (step.reporting_line_type === 'line_manager') {
    ids = [requester.emp_direct_supervisor_name_id ?? 0]
  } else if (step.reporting_line_type === 'hod') {
    ids = [requester.emp_department_id ? (await repo.findDepartmentHod(requester.emp_department_id, transaction)) ?? 0 : 0]
  } else if (step.reporting_line_type) {
    // the partner step goes to the employee's own partner when one is set (profile), else to every partner
    if (step.reporting_line_type === 'partner' && requester.partner_employee_id) {
      ids = await repo.filterActiveEmployeeIds([requester.partner_employee_id], transaction)
    }
    if (!ids.length) ids = await repo.findEmployeesByDesignationNames(REPORTING_LINE_DESIGNATIONS[step.reporting_line_type], transaction)
  }
  // inactive employees (left the company) can never approve
  const active = await repo.filterActiveEmployeeIds(unique(ids), transaction)
  return active.filter((id) => id !== requester.id)
}

type TResolvedStep = { approvers: number[]; reroutedFromId: number | null }

/**
 * Auto re-route (workflow setting "Enable auto re-route?"):
 * - an approver on approved leave today is replaced by the relief officer of that leave,
 *   or else by the approver's own line manager;
 * - candidates of a role step who are on leave are dropped while someone else can still approve;
 * - a required step nobody can approve goes to the HRMS admins (any of them can act).
 * Without the setting the step keeps its approvers and an admin re-routes it by hand.
 */
const autoReroute = async (
  step: Pick<ApprovalWorkflowStep, 'is_optional'>,
  approvers: number[],
  requester: TApprovalEmployee,
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<TResolvedStep> => {
  const usable = async (ids: (number | null | undefined)[]) =>
    (await repo.filterActiveEmployeeIds(unique(ids), transaction)).filter((id) => id !== requester.id)

  if (approvers.length) {
    const onLeave = await repo.findEmployeesOnLeave(approvers, today(), transaction)
    if (!onLeave.length) return { approvers, reroutedFromId: null }
    const away = new Set(onLeave.map((l) => l.employee_id))
    const available = approvers.filter((id) => !away.has(id))
    if (available.length) return { approvers: available, reroutedFromId: null }
    if (approvers.length === 1) {
      const original = approvers[0]!
      const leave = onLeave.find((l) => l.employee_id === original)
      const [relief] = await usable([leave?.relief_officer_id])
      if (relief) return { approvers: [relief], reroutedFromId: original }
      const manager = await repo.getEmployee(original, transaction)
      const [managerId] = await usable([manager?.emp_direct_supervisor_name_id])
      if (managerId) return { approvers: [managerId], reroutedFromId: original }
    }
    // everyone is away and nobody can stand in: keep the approvers (they can act or delegate)
    return { approvers, reroutedFromId: null }
  }

  if (step.is_optional) return { approvers: [], reroutedFromId: null }
  return { approvers: await usable(await repo.findHrAdminIds(transaction, requester.organization_id ?? undefined)), reroutedFromId: null }
}

/** Approvers of a workflow step, re-routed when the workflow asks for it */
const resolveStep = async (
  workflow: Pick<ApprovalWorkflow, 'auto_reroute_enabled'>,
  step: ApprovalWorkflowStep,
  requester: TApprovalEmployee,
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<TResolvedStep> => {
  const approvers = await resolveStepApprovers(step, requester, repo, transaction)
  if (!workflow.auto_reroute_enabled) return { approvers, reroutedFromId: null }
  return autoReroute(step, approvers, requester, repo, transaction)
}

const toCurrentStep = async (
  step: ApprovalRequestStep | undefined,
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<TApprovalCurrentStep | null> => {
  if (!step) return null
  const candidates = step.approver_id ? [] : (await repo.getStepCandidates([step.id], transaction)).map((c) => c.employee_id)
  return {
    id: step.id,
    step_order: step.step_order,
    step_label: step.step_label,
    approver_id: step.approver_id,
    candidate_ids: candidates,
  }
}

const outcomeOf = async (
  approvalRequestId: number,
  status: ApprovalRequest['status'],
  step: ApprovalRequestStep | undefined,
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<TApprovalOutcome> => {
  const currentStep = status === 'pending' ? await toCurrentStep(step, repo, transaction) : null
  return {
    approvalRequestId,
    status,
    currentStep,
    notifyIds: currentStep ? (currentStep.approver_id ? [currentStep.approver_id] : currentStep.candidate_ids) : [],
  }
}

/**
 * Starts a new approval cycle: the previous cycle of the record is closed, the workflow steps are resolved
 * to approvers and the first pending step becomes current. A workflow without resolvable steps is approved at once.
 */
export const startApproval = async (
  input: TStartApprovalInput,
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<TApprovalOutcome> => {
  const moduleId = await repo.findModuleIdByCode(input.moduleCode, transaction)
  if (!moduleId) {
    throw new HttpError({
      statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
      message: { tag: 'Module is not configured' },
      description: `m_module with code ${input.moduleCode} is missing`,
    })
  }
  const workflow = await repo.getWorkflowWithSteps(input.workflowId, transaction)
  if (!workflow || !workflow.is_active) throw badRequestError('Approval workflow is not active')
  const requester = await repo.getEmployee(input.requesterId, transaction)
  if (!requester) throw notFoundError('Employee', input.requesterId)

  const steps: TApprovalStepCreate[] = []
  for (const step of [...(workflow.approval_workflow_steps ?? [])].sort((a, b) => a.step_order - b.step_order)) {
    const { approvers, reroutedFromId } = await resolveStep(workflow, step, requester, repo, transaction)
    // optional steps without an approver are skipped; required ones wait for an admin re-route
    if (!approvers.length && !step.is_optional) {
      logger.warn(`Approval step ${step.step_order} of workflow ${workflow.id} has no approver for employee ${requester.id}`)
    }
    steps.push({
      workflow_step_id: step.id,
      step_order: step.step_order,
      step_label: stepLabel(step),
      approver_id: approvers.length === 1 ? approvers[0] ?? null : null,
      candidate_ids: approvers.length > 1 ? approvers : [],
      status: !approvers.length && step.is_optional ? 'skipped' : 'pending',
      is_optional: step.is_optional,
      rerouted_from_id: reroutedFromId,
    })
  }

  const first = steps.find((s) => s.status === 'pending')
  const now = new Date()
  await repo.closeCurrent(input.entityType, input.entityId, transaction)
  const request = await repo.createRequest(
    {
      workflow_id: workflow.id,
      module_id: moduleId,
      entity_type: input.entityType,
      entity_id: input.entityId,
      policy_id: input.policyId ?? null,
      requester_id: input.requesterId,
      initiated_by: input.initiatedBy,
      current_step_order: first?.step_order ?? null,
      status: first ? 'pending' : 'approved',
      submitted_at: now,
      completed_at: first ? null : now,
      created_by: input.initiatedBy,
    },
    transaction,
  )
  await repo.createSteps(request.id, steps, transaction)

  const created = await repo.getCurrent(input.entityType, input.entityId, transaction)
  const current = created?.approval_request_steps?.find((s) => s.step_order === first?.step_order)
  return outcomeOf(request.id, request.status, current, repo, transaction)
}

const loadPendingApproval = async (entity: TApprovalEntity, repo: TApprovalRepo, transaction: Transaction) => {
  const request = await repo.getCurrent(entity.entityType, entity.entityId, transaction)
  if (!request || request.status !== 'pending') throw badRequestError('There is no pending approval for this record')
  const step = request.approval_request_steps?.find((s) => s.step_order === request.current_step_order && s.status === 'pending')
  if (!step) throw badRequestError('There is no pending approval step for this record')
  return { request, step }
}

/** Approver, claimable candidate or delegate of the approver (maker-checker and self approval are refused) */
export const ensureCanAct = async (
  request: ApprovalRequest,
  step: ApprovalRequestStep,
  actorId: number,
  repo: TApprovalRepo,
  transaction: Transaction,
) => {
  if (actorId === request.requester_id) throw forbiddenError('You cannot approve your own request')
  if (request.workflow?.maker_checker_enabled && actorId === request.initiated_by) {
    throw forbiddenError('Maker-checker: the employee who raised the request cannot approve it')
  }
  if (step.approver_id === actorId) return
  const candidates = step.approver_id ? [] : (await repo.getStepCandidates([step.id], transaction)).map((c) => c.employee_id)
  if (candidates.includes(actorId)) return
  const delegators = await repo.findDelegatorsOf(actorId, request.module_id, today(), transaction)
  if ((step.approver_id && delegators.includes(step.approver_id)) || candidates.some((id) => delegators.includes(id))) return
  throw forbiddenError('You are not the approver of the current step')
}

const resolveComment = (workflow: ApprovalWorkflow | undefined, decision: 'approve' | 'decline', comment?: string | null) => {
  const text = comment?.trim() || null
  const show = decision === 'approve' ? workflow?.show_approval_comment ?? 1 : workflow?.show_decline_comment ?? 1
  const required = decision === 'approve' ? workflow?.approval_comment_required ?? 0 : workflow?.decline_comment_required ?? 1
  if (show && required && !text) {
    throw badRequestError(decision === 'approve' ? 'Approval comment is required' : 'Decline comment is required')
  }
  return show ? text : null
}

/**
 * Auto re-route of a step that becomes current later on: its single approver may have gone on leave
 * (or left) since the request started. Candidate steps are left alone (anyone of them can act).
 */
const rerouteIfAway = async (request: ApprovalRequest, step: ApprovalRequestStep, repo: TApprovalRepo, transaction: Transaction) => {
  if (!request.workflow?.auto_reroute_enabled || !step.approver_id) return step
  const requester = await repo.getEmployee(request.requester_id, transaction)
  if (!requester) return step
  const [stillActive] = await repo.filterActiveEmployeeIds([step.approver_id], transaction)
  const resolved = stillActive
    ? await autoReroute(step, [step.approver_id], requester, repo, transaction)
    : await autoReroute(step, [], requester, repo, transaction)
  const [newApprover] = resolved.approvers
  if (resolved.approvers.length !== 1 || !newApprover || newApprover === step.approver_id) return step
  await repo.updateStep(step.id, { approver_id: newApprover, rerouted_from_id: step.approver_id }, transaction)
  return Object.assign(step, { approver_id: newApprover, rerouted_from_id: step.approver_id })
}

/** Approves the current step; the next pending step becomes current or the request is approved */
export const approveStep = async (
  input: TApprovalEntity & { actorId: number; comment?: string | null },
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<TApprovalOutcome> => {
  const { request, step } = await loadPendingApproval(input, repo, transaction)
  await ensureCanAct(request, step, input.actorId, repo, transaction)
  const comment = resolveComment(request.workflow, 'approve', input.comment)
  const now = new Date()
  await repo.updateStep(
    step.id,
    { status: 'approved', comment, acted_by: input.actorId, acted_at: now, approver_id: step.approver_id ?? input.actorId },
    transaction,
  )

  const next = request.approval_request_steps?.find((s) => s.step_order > step.step_order && s.status === 'pending')
  if (next) {
    await repo.updateRequest(request.id, { current_step_order: next.step_order, updated_by: input.actorId }, transaction)
    const current = await rerouteIfAway(request, next, repo, transaction)
    return outcomeOf(request.id, 'pending', current, repo, transaction)
  }
  await repo.updateRequest(request.id, { status: 'approved', completed_at: now, updated_by: input.actorId }, transaction)
  return outcomeOf(request.id, 'approved', undefined, repo, transaction)
}

/** Declines the current step and the whole request; later steps are skipped */
export const declineStep = async (
  input: TApprovalEntity & { actorId: number; comment?: string | null },
  repo: TApprovalRepo,
  transaction: Transaction,
): Promise<TApprovalOutcome> => {
  const { request, step } = await loadPendingApproval(input, repo, transaction)
  await ensureCanAct(request, step, input.actorId, repo, transaction)
  const comment = resolveComment(request.workflow, 'decline', input.comment)
  const now = new Date()
  await repo.updateStep(
    step.id,
    { status: 'declined', comment, acted_by: input.actorId, acted_at: now, approver_id: step.approver_id ?? input.actorId },
    transaction,
  )
  for (const later of request.approval_request_steps?.filter((s) => s.step_order > step.step_order && s.status === 'pending') ?? []) {
    await repo.updateStep(later.id, { status: 'skipped' }, transaction)
  }
  await repo.updateRequest(request.id, { status: 'declined', completed_at: now, updated_by: input.actorId }, transaction)
  return outcomeOf(request.id, 'declined', undefined, repo, transaction)
}

/** Cancels a pending approval (requester withdrew the request). Does nothing when no approval is pending. */
export const cancelApproval = async (
  input: TApprovalEntity & { actorId: number },
  repo: TApprovalRepo,
  transaction: Transaction,
) => {
  const request = await repo.getCurrent(input.entityType, input.entityId, transaction)
  if (!request || request.status !== 'pending') return null
  for (const step of request.approval_request_steps?.filter((s) => s.status === 'pending') ?? []) {
    await repo.updateStep(step.id, { status: 'skipped' }, transaction)
  }
  await repo.updateRequest(request.id, { status: 'cancelled', completed_at: new Date(), updated_by: input.actorId }, transaction)
  return request.id
}

/** Admin re-routes a pending step (current step by default) to another employee */
export const rerouteStep = async (
  input: TApprovalEntity & { stepId?: number | null; newApproverId: number; actorId: number },
  repo: TApprovalRepo,
  transaction: Transaction,
) => {
  const request = await repo.getCurrent(input.entityType, input.entityId, transaction)
  if (!request || request.status !== 'pending') throw badRequestError('There is no pending approval for this record')
  const step = input.stepId
    ? request.approval_request_steps?.find((s) => s.id === input.stepId)
    : request.approval_request_steps?.find((s) => s.step_order === request.current_step_order)
  if (!step) throw notFoundError('Approval step', input.stepId ?? 0)
  if (step.status !== 'pending') throw badRequestError('Only a pending approval step can be re-routed')
  if (input.newApproverId === request.requester_id) throw badRequestError('The requester cannot approve their own request')
  if (input.newApproverId === step.approver_id) throw badRequestError('The step is already assigned to this employee')
  const approver = await repo.getEmployee(input.newApproverId, transaction)
  if (!approver) throw notFoundError('Employee', input.newApproverId)

  await repo.updateStep(
    step.id,
    { approver_id: input.newApproverId, rerouted_from_id: step.approver_id, rerouted_by: input.actorId },
    transaction,
  )
  return {
    approvalRequestId: request.id,
    stepId: step.id,
    stepLabel: step.step_label,
    previousApproverId: step.approver_id,
    isCurrent: step.step_order === request.current_step_order,
  }
}

/** Requester or admin reminds the current approver; returns the employees to notify */
export const nudgeApprover = async (input: TApprovalEntity & { actorId: number }, repo: TApprovalRepo, transaction: Transaction) => {
  const { request, step } = await loadPendingApproval(input, repo, transaction)
  await repo.updateStep(step.id, { nudge_count: step.nudge_count + 1, last_nudged_at: new Date() }, transaction)
  const current = await toCurrentStep(step, repo, transaction)
  return {
    approvalRequestId: request.id,
    stepLabel: step.step_label,
    notifyIds: current ? (current.approver_id ? [current.approver_id] : current.candidate_ids) : [],
  }
}

/** Approval Details: every step with approver, decision, comment, re-route and nudge information */
export const getApprovalDetails = async (entity: TApprovalEntity, repo: TApprovalRepo, transaction: Transaction) => {
  const request = await repo.getCurrent(entity.entityType, entity.entityId, transaction)
  if (!request) return null
  const steps = request.approval_request_steps ?? []
  const candidates = await repo.getStepCandidates(steps.filter((s) => !s.approver_id).map((s) => s.id), transaction)
  const names = new Map((await repo.getEmployeeNames(unique(candidates.map((c) => c.employee_id)), transaction)).map((e) => [e.id, e]))
  const json = request.toJSON() as ApprovalRequest & { approval_request_steps: ApprovalRequestStep[] }
  return {
    ...json,
    workflow: request.workflow ? { id: request.workflow.id, name: request.workflow.name } : null,
    approval_request_steps: (json.approval_request_steps ?? []).map((step) => ({
      ...step,
      is_current: request.status === 'pending' && step.step_order === request.current_step_order,
      candidates: candidates.filter((c) => c.step_id === step.id).map((c) => names.get(c.employee_id)).filter(Boolean),
    })),
  }
}

export type TApprovalStatusText = {
  /** e.g. "Pending Line Manager" */
  status_text: string | null
  /** e.g. "PENDING LINE MANAGER (Jane Doe)" */
  status_detail: string | null
  current_step_label: string | null
  current_approver: { id: number; employee_name: string } | null
}

/** Status text of the current step of an approval cycle (null texts when nothing is pending) */
export const describeApprovalStatus = (request: ApprovalRequest | null | undefined): TApprovalStatusText => {
  const empty = { status_text: null, status_detail: null, current_step_label: null, current_approver: null }
  if (!request || request.status !== 'pending') return empty
  const step = request.approval_request_steps?.find((s) => s.step_order === request.current_step_order)
  if (!step) return empty
  const label = step.step_label ?? 'Approval'
  const approver = step.approver ? { id: step.approver.id, employee_name: step.approver.employee_name } : null
  return {
    status_text: `Pending ${label}`,
    status_detail: `PENDING ${label.toUpperCase()}${approver ? ` (${approver.employee_name})` : ''}`,
    current_step_label: label,
    current_approver: approver,
  }
}

/** Pending current steps the employee can act on (own, claimable role steps and delegated approvals) */
export const listMyPendingApprovals = async (
  input: { actorId: number; entityTypes: string[]; page: number; pageSize: number },
  repo: TApprovalRepo,
  transaction: Transaction,
) => {
  const delegators = await repo.findDelegatorsOf(input.actorId, null, today(), transaction)
  const candidateStepIds = await repo.findCandidateStepIds(input.actorId, transaction)
  return repo.listPendingSteps(
    {
      approverIds: [input.actorId, ...delegators],
      candidateStepIds,
      entityTypes: input.entityTypes,
      page: input.page,
      pageSize: input.pageSize,
    },
    transaction,
  )
}

/**
 * Current steps whose workflow reminder is due (daily: once a day, weekly: once a week after the reminder time).
 * The reminder count / time is stored on the step; the caller sends the notification.
 */
export const collectDueReminders = async (entityTypes: string[], repo: TApprovalRepo, transaction: Transaction, now = new Date()) => {
  const steps = await repo.listStepsForReminder(entityTypes, transaction)
  const due: ApprovalRequestStep[] = []
  for (const step of steps) {
    const workflow = step.approval_request?.workflow
    if (!workflow) continue
    const interval = workflow.reminder_frequency === 'weekly' ? 7 : 1
    const timeReached = !workflow.reminder_time || dayjs(now).format('HH:mm:ss') >= workflow.reminder_time
    const lastSent = step.last_reminded_at ?? step.created_at
    if (!timeReached || dayjs(now).diff(dayjs(lastSent), 'day', true) < interval) continue
    await repo.updateStep(step.id, { reminder_count: step.reminder_count + 1, last_reminded_at: now }, transaction)
    due.push(step)
  }
  return due
}
