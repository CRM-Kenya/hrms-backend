import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { startApproval, cancelApproval } from '@/application/useCase/hrms/approvalEngine'
import {
  applyOutcome,
  EXIT_ENTITY,
  EXIT_EVENTS,
  EXIT_MODULE_CODE,
  notifyExit,
  TExitDeps,
} from '@/application/useCase/hrms/exitRequestUseCase'
import { generateExitActivities } from '@/application/useCase/hrms/exitActivityGenerator'
import { peopleByIds } from '@/application/useCase/hrms/disciplinaryShared'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestReason } from '@/infrastructure/orm/sqlize/models/ExitRequestReason'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import { AssignHrAttachment } from '@/infrastructure/orm/sqlize/models/AssignHrAttachment'

const LETTER_ENTITY = 'exit_request'
const LETTER_PURPOSE = 'resignation_letter'
/** folder the upload endpoint stores letters in (uploads/<folder>/<employee id>/...); a letter path must start with it */
export const EXIT_LETTER_FOLDER = 'exit-letter'
const OPEN = ['pending', 'approved', 'ongoing'] as const
const today = () => dayjs().format('YYYY-MM-DD')

const loadMine = (employeeId: number, transaction: Transaction) =>
  ExitRequest.findAll({
    where: { employee_id: employeeId, initiator_type: 'employee' },
    include: [
      { model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] },
      { model: ExitRequestReason, as: 'exit_request_reasons', include: [{ model: MExitReason, as: 'exit_reason', attributes: ['id', 'name'] }] },
    ],
    order: [['id', 'DESC']],
    transaction,
  })

const shape = (request: ExitRequest, letters: Map<number, AssignHrAttachment>) => {
  const file = letters.get(request.id)
  return {
    id: request.id,
    code: request.code,
    exit_mode: { id: request.exit_mode_id, name: request.exit_mode?.name ?? '' },
    residential_address: request.contact_address ?? '',
    phone_number: request.contact_phone ?? '',
    personal_email: request.contact_personal_email ?? '',
    request_date: request.request_date,
    last_working_day: request.last_working_day,
    reasons: (request.exit_request_reasons ?? []).map((r) => ({ id: r.exit_reason_id, name: r.exit_reason?.name ?? '' })),
    custom_reason: request.custom_reason,
    comment: request.exit_comment,
    letter: file
      ? { kind: 'file' as const, file_name: file.file_name ?? 'Resignation letter', path: file.path }
      : { kind: 'text' as const, text: request.resignation_letter_text ?? '' },
    status: request.status,
    created_at: request.created_at,
  }
}

/** The signed-in employee's own exit applications; "ongoing" is the one still being processed */
export const myExitUseCase = async (employeeId: number, transaction: Transaction) => {
  const requests = await loadMine(employeeId, transaction)
  const files = requests.length
    ? await AssignHrAttachment.findAll({
        where: { entity_type: LETTER_ENTITY, entity_id: { [Op.in]: requests.map((r) => r.id) }, attachment_purpose: LETTER_PURPOSE },
        order: [['id', 'DESC']],
        transaction,
      })
    : []
  const letters = new Map<number, AssignHrAttachment>()
  files.forEach((f) => letters.has(f.entity_id) || letters.set(f.entity_id, f))
  const rows = requests.map((r) => shape(r, letters))
  return { ongoing: rows.find((r) => (OPEN as readonly string[]).includes(r.status)) ?? null, applications: rows }
}

export type TMyExitInput = {
  exit_mode_id: number
  last_working_day: string
  reason_ids?: number[]
  custom_reason?: string | null
  comment?: string | null
  residential_address: string
  phone_number: string
  personal_email: string
  letter_text?: string | null
  letter_path?: string | null
  letter_name?: string | null
}

/** The employee applies to leave. The exit policy's "employee" initiator decides the approval, like the HR flow */
export const myExitCreateUseCase = async (input: TMyExitInput, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  const employee = await deps.exitRepo.getEmployee(actorId, transaction)
  if (!employee || !employee.is_active) throw badRequestError('Your employee record is not active')
  if (await deps.exitRepo.findOpenForEmployee(actorId, transaction)) throw conflictError('You already have an exit request in progress')
  if (dayjs(input.last_working_day).isBefore(dayjs(), 'day')) throw badRequestError('The last working day cannot be in the past')
  if (!(await deps.exitRepo.listExitModes(transaction)).some((m) => m.id === input.exit_mode_id)) throw badRequestError('Exit mode not found')
  const reasonIds = [...new Set(input.reason_ids ?? [])]
  if (reasonIds.length) {
    const valid = new Set((await deps.exitRepo.listExitReasons(transaction)).map((r) => r.id))
    const invalid = reasonIds.filter((id) => !valid.has(id))
    if (invalid.length) throw badRequestError(`Invalid exit reason id(s): ${invalid.join(', ')}`)
  }
  const letterText = input.letter_text?.trim()
  const letterPath = input.letter_path?.trim()
  if (!letterText && !letterPath) throw badRequestError('Add your resignation letter, or write it in the form')
  if (letterPath && !letterPath.startsWith(`uploads/${EXIT_LETTER_FOLDER}/${actorId}/`)) throw badRequestError('The resignation letter was not uploaded here')

  const policy = await deps.exitRepo.findExitPolicy(input.exit_mode_id, transaction, employee.emp_designation_id)
  const initiators = policy?.policy?.hr_exit_policy_initiators ?? []
  if (initiators.length && !initiators.some((i) => i.initiator_type === 'employee')) {
    throw badRequestError('Employees cannot start this type of exit. Please contact HR')
  }
  const initiator = initiators.find((i) => i.initiator_type === 'employee')
  const created = await deps.exitRepo.create(
    {
      employee_id: actorId,
      initiator_id: actorId,
      initiator_type: 'employee',
      exit_mode_id: input.exit_mode_id,
      policy_id: policy?.policy_id ?? null,
      request_date: today(),
      last_working_day: input.last_working_day,
      notice_period_days: null,
      exit_comment: input.comment?.trim() || null,
      resignation_letter_text: letterText || null,
      custom_reason: input.custom_reason?.trim() || null,
      contact_address: input.residential_address.trim(),
      contact_phone: input.phone_number.trim(),
      contact_personal_email: input.personal_email.trim(),
      status: 'pending',
      source: 'request',
      created_by: actorId,
    },
    transaction,
  )
  await deps.exitRepo.update(created.id, { code: `EXR-${String(created.id).padStart(5, '0')}` }, transaction)
  await deps.exitRepo.setReasons(created.id, reasonIds, transaction)
  if (letterPath) {
    await AssignHrAttachment.create(
      {
        entity_type: LETTER_ENTITY,
        entity_id: created.id,
        path: letterPath,
        file_name: input.letter_name?.trim() || 'Resignation letter',
        attachment_purpose: LETTER_PURPOSE,
        created_by: actorId,
      },
      { transaction },
    )
  }
  const request = (await deps.exitRepo.getById(created.id, transaction)) as ExitRequest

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
        requesterId: actorId,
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

/** The employee withdraws their own request while it is still waiting for a decision */
export const myExitCancelUseCase = async (id: number, actorId: number, deps: TExitDeps, transaction: Transaction) => {
  const request = await ExitRequest.findOne({ where: { id, employee_id: actorId, initiator_type: 'employee' }, transaction })
  if (!request) throw notFoundError('Exit request', id)
  if (request.status !== 'pending') throw conflictError('Only a request that is waiting for a decision can be cancelled')
  await cancelApproval({ entityType: EXIT_ENTITY, entityId: id, actorId }, deps.approvalRepo, transaction)
  await deps.exitRepo.update(id, { status: 'cancelled', cancelled_by: actorId, cancelled_at: new Date(), updated_by: actorId }, transaction)
  await notifyExit(EXIT_EVENTS.cancelled, [actorId], request, actorId, deps, transaction)
  return { success: true }
}

/* ------------------------------ clearance tasks ----------------------------- */

const CLOSED_REQUESTS = ['cancelled', 'declined', 'reinstated']

/** Clearance tasks assigned to the signed-in employee for colleagues who are leaving */
export const myExitTasksUseCase = async (actorId: number, transaction: Transaction) => {
  const rows = await ExitRequestActivity.findAll({
    where: { assignee_id: actorId },
    include: [
      { model: ExitRequest, as: 'exit_request', where: { status: { [Op.notIn]: CLOSED_REQUESTS } }, required: true },
      { model: ExitActivity, as: 'exit_activity', required: true },
    ],
    order: [['due_date', 'ASC'], ['id', 'ASC']],
    transaction,
  })
  const people = await peopleByIds(rows.map((r) => r.exit_request.employee_id), transaction)
  return rows.map((r) => {
    const who = people.get(r.exit_request.employee_id)
    return {
      id: r.id,
      activity: r.exit_activity.title,
      description: r.exit_activity.description,
      activity_type: r.exit_activity.activity_type,
      employee: { id: r.exit_request.employee_id, name: who?.employee_name ?? '', designation: who?.designation ?? null },
      last_working_day: r.exit_request.last_working_day,
      due_date: r.due_date,
      status: r.status,
      employee_comment: r.exit_activity.employee_comment_enabled ? r.employee_comment : null,
      assignee_comment: r.assignee_comment,
      comment_enabled: Boolean(r.exit_activity.assignee_comment_enabled),
      comment_required: Boolean(r.exit_activity.assignee_comment_required),
      can_confirm: Boolean(r.exit_activity.assignee_can_confirm),
      completed_at: r.completed_at,
    }
  })
}

/** The assignee starts a clearance task or signs it off; a task waits for the ones it depends on */
export const myExitTaskUpdateUseCase = async (
  id: number,
  input: { status: 'in_progress' | 'completed'; comment?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const row = await ExitRequestActivity.findOne({
    where: { id, assignee_id: actorId },
    include: [
      { model: ExitRequest, as: 'exit_request' },
      { model: ExitActivity, as: 'exit_activity' },
    ],
    transaction,
  })
  if (!row || CLOSED_REQUESTS.includes(row.exit_request.status)) throw notFoundError('Exit task', id)
  if (['completed', 'waived'].includes(row.status)) throw conflictError('This task is already closed')
  const activity = row.exit_activity
  const comment = input.comment?.trim() || null
  if (input.status === 'completed') {
    if (!activity.assignee_can_confirm) throw badRequestError('Only an administrator can sign off this task')
    if (activity.assignee_comment_required && !comment) throw badRequestError('Add a comment to sign this task off')
    const dependencies = await ExitActivityDependency.findAll({ where: { exit_activity_id: activity.id }, transaction })
    if (dependencies.length) {
      const pending = await ExitRequestActivity.count({
        where: {
          exit_request_id: row.exit_request_id,
          exit_activity_id: { [Op.in]: dependencies.map((d) => d.depends_on_activity_id) },
          status: { [Op.notIn]: ['completed', 'waived'] },
        },
        transaction,
      })
      if (pending) throw badRequestError('Finish the tasks this one depends on first')
    }
  }
  await row.update(
    {
      status: input.status,
      assignee_comment: comment ?? row.assignee_comment,
      ...(input.status === 'completed' ? { completed_by: actorId, completed_at: new Date() } : {}),
      updated_by: actorId,
    },
    { transaction },
  )
  return { success: true, status: input.status }
}
