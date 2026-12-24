import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import {
  PostApiV1HrmsMyTrainingRequestsBody,
  PostApiV1HrmsTrainingRequestsIdDecisionBody,
  PutApiV1HrmsTrainingSettingsBody,
} from '@/domain/types/models/api.schemas'
import type { TrainingRequest } from '@/infrastructure/orm/sqlize/models/TrainingRequest'
import { mySqlApprovalRequestRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import type { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { mySqlTrainingRepoPort, TTrainingRequestFilters } from '@/application/port/mysql/hrms/mySqlTrainingRepoPort'
import { approveStep, cancelApproval, declineStep, getApprovalDetails, startApproval, TApprovalOutcome } from './approvalEngine'
import { sendHrNotification } from './hrNotificationUseCase'
import { badRequestError, conflictError, notFoundError } from './employeeCommon'

// B301 Training Management: a training request of an employee, with the approval workflow. The design is PRELIMINARY.

/** the module the approval workflows of a training request belong to */
export const TRAINING_REQUEST_MODULE_CODE = 'hrms.training.request'
export const TRAINING_REQUEST_ENTITY = 'training_request'
const WORKFLOW_KEY = 'training_request.approval_workflow'

/** the module settings (hr_module_settings) the workflow of the requests is kept in */
export type TModuleSettingsRepo = {
  findModuleIdByCode: (code: string, transaction: Transaction) => Promise<number | null>
  listSettings: (moduleId: number, transaction: Transaction) => Promise<HrModuleSetting[]>
  upsertSetting: (
    moduleId: number,
    input: { setting_key: string; setting_value: string | null; value_type: 'boolean' | 'string'; approval_workflow_id: number | null; description: string },
    userId: number | undefined,
    transaction: Transaction,
  ) => Promise<void>
  isWorkflowActive: (id: number, transaction: Transaction) => Promise<boolean>
}

export type TTrainingRequestDeps = {
  trainingRepo: mySqlTrainingRepoPort<Transaction>
  approvalRepo: mySqlApprovalRequestRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
  settingsRepo: TModuleSettingsRepo
}

const codeOf = (id: number) => `TRQ${String(id).padStart(6, '0')}`
const num = (value: unknown) => (value === null || value === undefined ? null : Number(value))

// ---------- the approval workflow of the requests (none = HR decides directly) ----------

export const trainingSettingsGetUseCase = async ({ settingsRepo }: TTrainingRequestDeps, transaction: Transaction) => {
  const moduleId = await settingsRepo.findModuleIdByCode(TRAINING_REQUEST_MODULE_CODE, transaction)
  const rows = moduleId ? await settingsRepo.listSettings(moduleId, transaction) : []
  return { approval_workflow_id: rows.find((r) => r.setting_key === WORKFLOW_KEY)?.approval_workflow_id ?? null }
}

export const trainingSettingsSaveUseCase = async (deps: TTrainingRequestDeps, input: PutApiV1HrmsTrainingSettingsBody, userId: number | undefined, transaction: Transaction) => {
  const { settingsRepo } = deps
  const moduleId = await settingsRepo.findModuleIdByCode(TRAINING_REQUEST_MODULE_CODE, transaction)
  if (!moduleId) throw badRequestError('Module is not configured', `Module ${TRAINING_REQUEST_MODULE_CODE} is missing: run db/training_management.sql`)
  const workflowId = input.approval_workflow_id ?? null
  if (workflowId && !(await settingsRepo.isWorkflowActive(workflowId, transaction))) throw badRequestError('The approval workflow is not active', `Workflow ${workflowId} is not active`)
  await settingsRepo.upsertSetting(moduleId, { setting_key: WORKFLOW_KEY, setting_value: null, value_type: 'string', approval_workflow_id: workflowId, description: 'Training request approval workflow' }, userId, transaction)
  return { success: true }
}

// ---------- shaping ----------

const requestOut = (r: TrainingRequest) => ({
  id: r.id,
  code: r.code ?? codeOf(r.id),
  employee: r.employee ? { id: r.employee.id, code: r.employee.code ?? null, employee_name: r.employee.employee_name } : null,
  training_program_id: r.training_program_id ?? null,
  program: r.program ? { id: r.program.id, title: r.program.title, start_date: r.program.start_date, end_date: r.program.end_date, status: r.program.status } : null,
  title: r.program?.title ?? r.requested_title ?? '',
  requested_title: r.requested_title,
  justification: r.justification,
  estimated_cost: num(r.estimated_cost),
  status: r.status,
  created_at: r.get('created_at'),
})

const notifyEmployee = async ({ trainingRepo, notificationRepo }: TTrainingRequestDeps, eventKey: string, request: TrainingRequest, actorId: number, transaction: Transaction) => {
  const actor = await trainingRepo.findEmployee(actorId, transaction)
  await sendHrNotification(
    {
      eventKey,
      recipientIds: [request.employee_id],
      entityId: request.id,
      code: request.code ?? codeOf(request.id),
      modulePath: '/self-services/training',
      createdBy: actorId,
      replacements: { '#Code': request.code ?? codeOf(request.id), '#Title': request.program?.title ?? request.requested_title ?? '', '#UserName': actor?.employee_name ?? '' },
    },
    notificationRepo,
    transaction,
  )
}

/** approving a request for a programme nominates the employee (a full or closed programme cannot take them) */
const nominate = async ({ trainingRepo }: TTrainingRequestDeps, request: TrainingRequest, actorId: number, transaction: Transaction) => {
  if (!request.training_program_id) return
  const program = await trainingRepo.findProgram(request.training_program_id, transaction)
  if (!program) throw notFoundError('Training programme', request.training_program_id)
  if (program.status === 'completed' || program.status === 'cancelled') throw conflictError(`The programme is ${program.status}: the employee cannot be nominated`)
  if ((await trainingRepo.participantEmployeeIds(program.id, [request.employee_id], transaction)).length) return
  const taken = (await trainingRepo.participantCounts([program.id], transaction)).get(program.id) ?? 0
  if (program.capacity !== null && taken >= program.capacity) throw conflictError('The programme is full: no place is left for this employee')
  await trainingRepo.createParticipants([{ training_program_id: program.id, employee_id: request.employee_id, training_request_id: request.id, status: 'nominated' as const, created_by: actorId }], transaction)
}

/** the decision is final: approved nominates the employee, declined closes the request */
const settle = async (deps: TTrainingRequestDeps, request: TrainingRequest, outcome: Pick<TApprovalOutcome, 'status'>, actorId: number, transaction: Transaction) => {
  if (outcome.status === 'approved') {
    await nominate(deps, request, actorId, transaction)
    await request.update({ status: 'approved', updated_by: actorId }, { transaction })
    await notifyEmployee(deps, 'training.request.approved', request, actorId, transaction)
  } else if (outcome.status === 'declined') {
    await request.update({ status: 'declined', updated_by: actorId }, { transaction })
    await notifyEmployee(deps, 'training.request.declined', request, actorId, transaction)
  }
}

// ---------- the employee side ----------

export const myTrainingProgramsUseCase = async ({ trainingRepo }: TTrainingRequestDeps, employeeId: number, transaction: Transaction) => {
  const employee = await trainingRepo.findEmployee(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  const programs = await trainingRepo.openPrograms(employee.emp_doc_sponsor_id ?? null, dayjs().format('YYYY-MM-DD'), transaction)
  const taken = await trainingRepo.participantCounts(programs.map((p) => p.id), transaction)
  return programs.map((p) => ({
    id: p.id,
    code: p.code,
    title: p.title,
    description: p.description,
    provider: p.provider,
    delivery_mode: p.delivery_mode,
    venue: p.venue,
    start_date: p.start_date,
    end_date: p.end_date,
    cpd_hours: num(p.cpd_hours),
    places_left: p.capacity === null ? null : Math.max(p.capacity - (taken.get(p.id) ?? 0), 0),
  }))
}

export const myTrainingApplyUseCase = async (deps: TTrainingRequestDeps, employeeId: number, input: PostApiV1HrmsMyTrainingRequestsBody, transaction: Transaction) => {
  const { trainingRepo, approvalRepo } = deps
  const employee = await trainingRepo.findEmployee(employeeId, transaction)
  if (!employee || !employee.is_active) throw badRequestError('Employee not found or already exited')
  const title = input.requested_title?.trim() || null
  const programId = input.training_program_id ? Number(input.training_program_id) : null
  if (!programId && !title) throw badRequestError('Choose a programme from the calendar or write the training you need')
  if (programId) {
    const program = await trainingRepo.findProgram(programId, transaction)
    const organizationId = employee.emp_doc_sponsor_id ?? null
    // a programme of another organization is not offered, so it is "not found" to this employee
    if (!program || (program.organization_id && program.organization_id !== organizationId)) throw notFoundError('Training programme', programId)
    if (program.status !== 'planned' && program.status !== 'open') throw conflictError(`The programme is ${program.status.replace('_', ' ')}: it cannot take new requests`)
    if (dayjs(program.end_date).isBefore(dayjs(), 'day')) throw conflictError('The programme has already ended')
    if ((await trainingRepo.participantEmployeeIds(programId, [employeeId], transaction)).length) throw conflictError('You are already nominated to this programme')
    if (await trainingRepo.hasLiveRequest(employeeId, programId, transaction)) throw conflictError('You already asked for this programme')
  }
  if (input.estimated_cost !== undefined && input.estimated_cost !== null && input.estimated_cost < 0) throw badRequestError('The estimated cost cannot be negative')
  const request = await trainingRepo.createRequest(
    {
      employee_id: employeeId,
      requested_by: employeeId,
      training_program_id: programId,
      requested_title: programId ? null : title,
      justification: input.justification?.trim() || null,
      estimated_cost: input.estimated_cost ?? null,
      status: 'pending',
      is_active: 1,
      created_by: employeeId,
    },
    transaction,
  )
  await request.update({ code: codeOf(request.id) }, { transaction })
  const { approval_workflow_id: workflowId } = await trainingSettingsGetUseCase(deps, transaction)
  if (workflowId) {
    const outcome = await startApproval(
      { moduleCode: TRAINING_REQUEST_MODULE_CODE, entityType: TRAINING_REQUEST_ENTITY, entityId: request.id, workflowId, policyId: null, requesterId: employeeId, initiatedBy: employeeId },
      approvalRepo,
      transaction,
    )
    const loaded = (await trainingRepo.findRequest(request.id, transaction))!
    await settle(deps, loaded, outcome, employeeId, transaction)
  }
  return { success: true, id: request.id, code: codeOf(request.id), status: (await trainingRepo.findRequest(request.id, transaction))!.status }
}

export const myTrainingListUseCase = async ({ trainingRepo }: TTrainingRequestDeps, employeeId: number, filters: { page: number; pageSize: number; status?: string }, transaction: Transaction) => {
  const { rows, count } = await trainingRepo.requestPage({ ...filters, employeeId }, transaction)
  return { count, rows: rows.map(requestOut) }
}

export const myTrainingCancelUseCase = async (deps: TTrainingRequestDeps, id: number, employeeId: number, transaction: Transaction) => {
  const request = await deps.trainingRepo.findRequest(id, transaction)
  // another employee's request is "not found" to this employee
  if (!request || request.employee_id !== employeeId) throw notFoundError('Training request', id)
  if (request.status !== 'pending') throw conflictError('Only a request waiting for a decision can be cancelled')
  await cancelApproval({ entityType: TRAINING_REQUEST_ENTITY, entityId: id, actorId: employeeId }, deps.approvalRepo, transaction)
  await request.update({ status: 'cancelled', updated_by: employeeId }, { transaction })
  return { success: true }
}

// ---------- the HR side ----------

export const trainingRequestListUseCase = async ({ trainingRepo }: TTrainingRequestDeps, filters: TTrainingRequestFilters, transaction: Transaction) => {
  const { rows, count } = await trainingRepo.requestPage(filters, transaction)
  return { count, rows: rows.map(requestOut) }
}

export const trainingRequestGetUseCase = async (deps: TTrainingRequestDeps, id: number, transaction: Transaction) => {
  const request = await deps.trainingRepo.findRequest(id, transaction)
  if (!request) throw notFoundError('Training request', id)
  return { ...requestOut(request), approval: await getApprovalDetails({ entityType: TRAINING_REQUEST_ENTITY, entityId: id }, deps.approvalRepo, transaction) }
}

export const trainingRequestDecisionUseCase = async (deps: TTrainingRequestDeps, id: number, input: PostApiV1HrmsTrainingRequestsIdDecisionBody, actorId: number, transaction: Transaction) => {
  const { trainingRepo, approvalRepo } = deps
  const request = await trainingRepo.findRequest(id, transaction)
  if (!request) throw notFoundError('Training request', id)
  if (request.status !== 'pending') throw badRequestError('Only a request waiting for a decision can be approved or declined')
  // a request that went through an approval workflow is decided by its approvers, step by step
  const approval = await approvalRepo.getCurrent(TRAINING_REQUEST_ENTITY, id, transaction)
  if (approval?.status === 'pending') {
    const entity = { entityType: TRAINING_REQUEST_ENTITY, entityId: id, actorId, comment: input.comment }
    const outcome = input.decision === 'approve' ? await approveStep(entity, approvalRepo, transaction) : await declineStep(entity, approvalRepo, transaction)
    await settle(deps, request, outcome, actorId, transaction)
    return { success: true, status: (await trainingRepo.findRequest(id, transaction))!.status }
  }
  if (input.decision === 'decline' && !input.comment?.trim()) throw badRequestError('Give a reason for declining the request')
  if (input.decision === 'decline') await request.update({ justification: [request.justification, `Declined: ${input.comment!.trim()}`].filter(Boolean).join('\n') }, { transaction })
  await settle(deps, request, { status: input.decision === 'approve' ? 'approved' : 'declined' }, actorId, transaction)
  return { success: true, status: input.decision === 'approve' ? ('approved' as const) : ('declined' as const) }
}
