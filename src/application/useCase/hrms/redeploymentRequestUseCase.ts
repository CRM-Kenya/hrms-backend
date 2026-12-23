import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlRedeploymentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRedeploymentRepository'
import {
  approveStep,
  cancelApproval,
  declineStep,
  describeApprovalStatus,
  getApprovalDetails,
  startApproval,
  TApprovalOutcome,
} from '@/application/useCase/hrms/approvalEngine'
import { loadRedeploymentSettings, REDEPLOYMENT_MODULE_CODE } from '@/application/useCase/hrms/redeploymentUseCase'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import type { EmployeeRedeploymentRequest } from '@/infrastructure/orm/sqlize/models/EmployeeRedeploymentRequest'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { mySqlRedeploymentRequestDataRepository as redeploymentRequestData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRedeploymentRequestDataRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { sendHrNotification } from '@/application/useCase/hrms/hrNotificationUseCase'

export const REDEPLOYMENT_ENTITY = 'employee_redeployment_request'
const approvalRepo = MySqlApprovalRequestRepository

type TStatus = EmployeeRedeploymentRequest['status']
const STATUS_LABELS: Record<TStatus, string> = {
  pending_processing: 'Pending processing',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
  effected: 'Effected',
}
/** the request is still waiting for a decision */
const OPEN: TStatus[] = ['pending_processing']

const scopeOf = (scope: string) => (scope.toLowerCase() === 'inter' ? 'inter' : 'intra')
const nameOf = (row?: { name?: string | null } | null) => row?.name ?? null

const include = [
  { model: redeploymentRequestData.employee, as: 'employee', attributes: ['id', 'code', 'employee_name', 'emp_designation_id', 'emp_gross_salary'] },
  { model: redeploymentRequestData.department, as: 'department', attributes: ['id', 'name'] },
  { model: redeploymentRequestData.mJobRoles, as: 'job_role', attributes: ['id', 'name'] },
  { model: redeploymentRequestData.employee, as: 'proposed_supervisor', attributes: ['id', 'code', 'employee_name'] },
  { model: redeploymentRequestData.designation, as: 'proposed_designation', attributes: ['id', 'name'] },
  { model: redeploymentRequestData.mRedeploymentReason, as: 'reason', attributes: ['id', 'name'] },
  { model: redeploymentRequestData.department, as: 'current_department', attributes: ['id', 'name'] },
  { model: redeploymentRequestData.mJobRoles, as: 'current_job_role', attributes: ['id', 'name'] },
  { model: redeploymentRequestData.mOffices, as: 'current_office', attributes: ['id', 'name'] },
]

type TLoaded = EmployeeRedeploymentRequest & { created_at?: Date }

/** The new office and company are stored by id only, so they are read for the screens in one query each */
const lookups = async (rows: TLoaded[], transaction: Transaction) => {
  const officeIds = [...new Set(rows.map((r) => r.proposed_office_id).filter((id): id is number => Boolean(id)))]
  const orgIds = [...new Set(rows.map((r) => r.proposed_organization_id).filter((id): id is number => Boolean(id)))]
  const [offices, orgs] = await Promise.all([
    officeIds.length ? redeploymentRequestData.mOffices.findAll({ where: { id: { [Op.in]: officeIds } }, attributes: ['id', 'name'], transaction }) : [],
    orgIds.length ? redeploymentRequestData.organization.findAll({ where: { id: { [Op.in]: orgIds } }, attributes: ['id', 'name'], transaction }) : [],
  ])
  return { offices: new Map(offices.map((o) => [o.id, o.name])), orgs: new Map(orgs.map((o) => [o.id, o.name])) }
}

const statusText = (request: TLoaded, approval?: ApprovalRequest | null) => {
  const described = describeApprovalStatus(OPEN.includes(request.status) ? approval : null)
  if (described.status_text) return described
  const label = OPEN.includes(request.status) ? 'Pending HR approval' : STATUS_LABELS[request.status]
  return { ...described, status_text: label, status_detail: label.toUpperCase() }
}

const serialize = (request: TLoaded, maps: Awaited<ReturnType<typeof lookups>>, approval?: ApprovalRequest | null) => ({
  id: request.id,
  code: request.code,
  scope: scopeOf(request.scope),
  status: request.status,
  ...statusText(request, approval),
  employee: request.employee
    ? { id: request.employee.id, code: request.employee.code, employee_name: request.employee.employee_name }
    : null,
  department: request.department ? { id: request.department.id, name: request.department.name } : null,
  job_role: request.job_role ? { id: request.job_role.id, name: request.job_role.name } : null,
  region: request.region,
  office: request.proposed_office_id ? { id: request.proposed_office_id, name: maps.offices.get(request.proposed_office_id) ?? '' } : null,
  company: request.proposed_organization_id ? { id: request.proposed_organization_id, name: maps.orgs.get(request.proposed_organization_id) ?? '' } : null,
  supervisor: request.proposed_supervisor
    ? { id: request.proposed_supervisor.id, name: request.proposed_supervisor.employee_name, code: request.proposed_supervisor.code }
    : null,
  pay_group: nameOf(request.proposed_designation),
  proposed_gross_salary: request.proposed_gross_salary,
  reason: request.reason ? { id: request.reason.id, name: request.reason.name } : null,
  reason_description: request.reason_description,
  proposed_start_date: request.proposed_start_date,
  current: {
    department: nameOf(request.current_department),
    job_role: nameOf(request.current_job_role),
    location: nameOf(request.current_office),
  },
  effected_at: request.effected_at,
  created_at: request.created_at ?? null,
})

const approvalsOf = async (ids: number[], transaction: Transaction) =>
  new Map((await approvalRepo.getCurrentForEntities(REDEPLOYMENT_ENTITY, ids, transaction)).map((a) => [a.entity_id, a]))

const shapeAll = async (rows: TLoaded[], transaction: Transaction) => {
  const [maps, approvals] = await Promise.all([lookups(rows, transaction), approvalsOf(rows.map((r) => r.id), transaction)])
  return rows.map((r) => serialize(r, maps, approvals.get(r.id)))
}

/* ------------------------------ Self Service ------------------------------ */

/** Reasons and which scopes are switched on, for the Apply form */
export const redeploymentOptionsUseCase = async (transaction: Transaction) => {
  const [reasons, settings] = await Promise.all([
    redeploymentRequestData.mRedeploymentReason.findAll({ where: { is_active: 1 }, attributes: ['id', 'name', 'requires_description'], order: [['id', 'ASC']], transaction }),
    loadRedeploymentSettings(MySqlRedeploymentRepository, transaction),
  ])
  return {
    reasons: reasons.map((r) => ({ id: r.id, name: r.name, requires_description: Boolean(r.requires_description) })),
    intra_enabled: settings.intra_enabled,
    inter_enabled: settings.inter_enabled,
  }
}

export const myRedeploymentsUseCase = async (employeeId: number, transaction: Transaction) => {
  const rows = (await redeploymentRequestData.employeeRedeploymentRequest.findAll({
    where: { employee_id: employeeId },
    include,
    order: [['id', 'DESC']],
    transaction,
  })) as TLoaded[]
  return shapeAll(rows, transaction)
}

export type TMyRedeploymentInput = {
  scope: 'intra' | 'inter'
  department_id: number
  job_role_id: number
  region: string
  office_id: number
  organization_id?: number | null
  supervisor_id?: number | null
  reason_id: number
  reason_description?: string | null
  proposed_start_date: string
}

/** The employee asks to move; the workflow of the scope in the Redeployment Settings (or HR directly) decides */
export const myRedeploymentCreateUseCase = async (input: TMyRedeploymentInput, actorId: number, transaction: Transaction) => {
  const employee = await redeploymentRequestData.employee.findByPk(actorId, {
    attributes: ['id', 'is_active', 'emp_department_id', 'job_role_id', 'office_id'],
    transaction,
  })
  if (!employee || !employee.is_active) throw badRequestError('Your employee record is not active')
  const settings = await loadRedeploymentSettings(MySqlRedeploymentRepository, transaction)
  const inter = input.scope === 'inter'
  if (inter ? !settings.inter_enabled : !settings.intra_enabled) {
    throw badRequestError(`${inter ? 'Inter' : 'Intra'}-subsidiary redeployment is switched off`)
  }
  if (await redeploymentRequestData.employeeRedeploymentRequest.count({ where: { employee_id: actorId, status: { [Op.in]: OPEN } }, transaction })) {
    throw conflictError('You already have a redeployment request waiting for a decision')
  }
  if (dayjs(input.proposed_start_date).isBefore(dayjs(), 'day')) throw badRequestError('The proposed start date cannot be in the past')

  const [role, office, reason, supervisor, organization] = await Promise.all([
    redeploymentRequestData.mJobRoles.findOne({ where: { id: input.job_role_id }, attributes: ['id', 'department_id'], transaction }),
    redeploymentRequestData.mOffices.findByPk(input.office_id, { attributes: ['id'], transaction }),
    redeploymentRequestData.mRedeploymentReason.findOne({ where: { id: input.reason_id, is_active: 1 }, transaction }),
    input.supervisor_id ? redeploymentRequestData.employee.findOne({ where: { id: input.supervisor_id, is_active: 1 }, attributes: ['id'], transaction }) : null,
    input.organization_id ? redeploymentRequestData.organization.findByPk(input.organization_id, { attributes: ['id'], transaction }) : null,
  ])
  if (!(await redeploymentRequestData.department.count({ where: { id: input.department_id }, transaction }))) throw badRequestError('Department not found')
  if (!role || role.department_id !== input.department_id) throw badRequestError('The job role does not belong to the department')
  if (!office) throw badRequestError('Location not found')
  if (!reason) throw badRequestError('Reason for redeployment not found')
  if (reason.requires_description && !input.reason_description?.trim()) throw badRequestError('Describe the reason for redeployment')
  if (input.supervisor_id && (!supervisor || input.supervisor_id === actorId)) throw badRequestError('Choose another active employee as the supervisor')
  if (inter && !organization) throw badRequestError('Choose the company you want to move to')

  const created = await redeploymentRequestData.employeeRedeploymentRequest.create(
    {
      employee_id: actorId,
      requested_by: actorId,
      scope: inter ? 'Inter' : 'Intra',
      department_id: input.department_id,
      job_role_id: input.job_role_id,
      region: input.region.trim(),
      proposed_office_id: input.office_id,
      proposed_organization_id: inter ? input.organization_id ?? null : null,
      proposed_supervisor_id: input.supervisor_id ?? null,
      proposed_start_date: input.proposed_start_date,
      reason_id: input.reason_id,
      reason_description: input.reason_description?.trim() || null,
      current_department_id: employee.emp_department_id ?? null,
      current_job_role_id: employee.job_role_id ?? null,
      current_office_id: employee.office_id ?? null,
      approval_required: 1,
      notify_employee: 0,
      status: 'pending_processing',
      created_by: actorId,
    } as never,
    { transaction },
  )
  await created.update({ code: `RDP${String(created.id).padStart(6, '0')}` }, { transaction })

  const workflowId = inter ? settings.inter_approval_workflow_id : settings.intra_approval_workflow_id
  if (!workflowId) return { success: true, id: created.id, status: 'pending_processing' }
  const outcome = await startApproval(
    {
      moduleCode: REDEPLOYMENT_MODULE_CODE,
      entityType: REDEPLOYMENT_ENTITY,
      entityId: created.id,
      workflowId,
      policyId: null,
      requesterId: actorId,
      initiatedBy: actorId,
    },
    approvalRepo,
    transaction,
  )
  await settle(created.id, outcome, actorId, transaction)
  return { success: true, id: created.id, status: (await redeploymentRequestData.employeeRedeploymentRequest.findByPk(created.id, { transaction }))!.status }
}

/** Cancel transfer: the employee withdraws their own request while it waits */
export const myRedeploymentCancelUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const request = await redeploymentRequestData.employeeRedeploymentRequest.findOne({ where: { id, employee_id: actorId }, transaction })
  if (!request) throw notFoundError('Redeployment request', id)
  if (!OPEN.includes(request.status)) throw conflictError('Only a request that is waiting for a decision can be cancelled')
  await cancelApproval({ entityType: REDEPLOYMENT_ENTITY, entityId: id, actorId }, approvalRepo, transaction)
  await request.update({ status: 'cancelled', updated_by: actorId }, { transaction })
  return { success: true }
}

/* ---------------------------------- HR side --------------------------------- */

/** Approved: the position of the employee changes now, like a redeployment from the bulk sheet */
const effect = async (request: EmployeeRedeploymentRequest, actorId: number, transaction: Transaction) => {
  const employee = await redeploymentRequestData.employee.findByPk(request.employee_id, { transaction })
  if (!employee) throw notFoundError('Employee', request.employee_id)
  const settings = await loadRedeploymentSettings(MySqlRedeploymentRepository, transaction)
  await MySqlRedeploymentRepository.applyToEmployee(
    employee,
    {
      employee_id: request.employee_id,
      requested_by: actorId,
      scope: scopeOf(request.scope) === 'inter' ? 'Inter' : 'Intra',
      department_id: request.department_id,
      job_role_id: request.job_role_id,
      region: request.region,
      proposed_office_id: request.proposed_office_id as number,
      proposed_organization_id: request.proposed_organization_id,
      proposed_supervisor_id: request.proposed_supervisor_id,
      countersigning_id: request.countersigning_id,
      proposed_designation_id: request.proposed_designation_id,
      proposed_gross_salary: request.proposed_gross_salary,
      proposed_start_date: request.proposed_start_date,
      reason_id: request.reason_id,
      contract_type: request.contract_type,
      contract_end_date: request.contract_end_date,
      cost_center: request.cost_center,
      retain_confirmation: request.retain_confirmation,
      approval_required: request.approval_required,
      notify_employee: request.notify_employee,
      letter_template: request.letter_template,
    },
    settings.salary_edit_allowed,
    transaction,
  )
  await request.update({ status: 'effected', effected_at: new Date(), updated_by: actorId }, { transaction })
  await notifyRedeployment('redeployment.effected', request, actorId, transaction)
}

/** In-app notification to the employee the request is about (skipped when the template is missing) */
const notifyRedeployment = async (eventKey: string, request: EmployeeRedeploymentRequest, actorId: number, transaction: Transaction) => {
  const [actor, department, role] = await Promise.all([
    redeploymentRequestData.employee.findByPk(actorId, { attributes: ['employee_name'], transaction }),
    redeploymentRequestData.department.findByPk(request.department_id, { attributes: ['name'], transaction }),
    redeploymentRequestData.mJobRoles.findByPk(request.job_role_id, { attributes: ['name'], transaction }),
  ])
  await sendHrNotification(
    {
      eventKey,
      recipientIds: [request.employee_id],
      entityId: request.id,
      code: request.code,
      modulePath: '/hrms/hris/redeployment',
      createdBy: actorId,
      replacements: { '#Code': request.code, '#UserName': actor?.employee_name, '#Department': department?.name, '#JobRole': role?.name, '#StartDate': dayjs(request.proposed_start_date).format('DD MMM YYYY') },
    },
    MySqlHrNotificationRepository,
    transaction,
  )
}

const settle = async (id: number, outcome: Pick<TApprovalOutcome, 'status'>, actorId: number, transaction: Transaction) => {
  const request = await redeploymentRequestData.employeeRedeploymentRequest.findByPk(id, { transaction })
  if (!request) throw notFoundError('Redeployment request', id)
  if (outcome.status === 'approved') await effect(request, actorId, transaction)
  else if (outcome.status === 'declined') {
    await request.update({ status: 'declined', updated_by: actorId }, { transaction })
    await notifyRedeployment('redeployment.declined', request, actorId, transaction)
  }
}

export const redeploymentListUseCase = async (
  query: { page: number; pageSize: number; search?: string; status?: string; scope?: string },
  transaction: Transaction,
) => {
  const and: WhereOptions[] = []
  if (query.status && (Object.keys(STATUS_LABELS) as string[]).includes(query.status)) and.push({ status: query.status })
  if (query.scope === 'intra' || query.scope === 'inter') and.push({ scope: query.scope === 'inter' ? 'Inter' : 'Intra' })
  const term = query.search?.trim()
  if (term) {
    and.push({ [Op.or]: [{ '$employee.employee_name$': { [Op.like]: `%${term}%` } }, { '$employee.code$': { [Op.like]: `%${term}%` } }, { code: { [Op.like]: `%${term}%` } }] })
  }
  const result = await redeploymentRequestData.employeeRedeploymentRequest.findAndCountAll({
    where: and.length ? { [Op.and]: and } : undefined,
    include,
    order: [['id', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
    subQuery: false,
    transaction,
  })
  return { count: result.count, rows: await shapeAll(result.rows as TLoaded[], transaction) }
}

export const redeploymentGetUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const request = (await redeploymentRequestData.employeeRedeploymentRequest.findByPk(id, { include, transaction })) as TLoaded | null
  if (!request) throw notFoundError('Redeployment request', id)
  const [row] = await shapeAll([request], transaction)
  const approval = await approvalRepo.getCurrent(REDEPLOYMENT_ENTITY, id, transaction)
  const pendingStep = approval?.status === 'pending' ? approval.approval_request_steps?.find((s) => s.step_order === approval.current_step_order) : null
  return {
    ...row,
    approval: await getApprovalDetails({ entityType: REDEPLOYMENT_ENTITY, entityId: id }, approvalRepo, transaction),
    decision_mode: !OPEN.includes(request.status) ? null : pendingStep ? 'workflow' : 'hr',
    can_decide: OPEN.includes(request.status) && (!pendingStep || pendingStep.approver_id === actorId || !pendingStep.approver_id),
  }
}

export const redeploymentDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const request = await redeploymentRequestData.employeeRedeploymentRequest.findByPk(id, { transaction })
  if (!request) throw notFoundError('Redeployment request', id)
  if (!OPEN.includes(request.status)) throw badRequestError('Only a request waiting for a decision can be approved or declined')
  const approval = await approvalRepo.getCurrent(REDEPLOYMENT_ENTITY, id, transaction)
  if (approval?.status === 'pending') {
    const entity = { entityType: REDEPLOYMENT_ENTITY, entityId: id, actorId, comment: input.comment }
    const outcome = input.decision === 'approve' ? await approveStep(entity, approvalRepo, transaction) : await declineStep(entity, approvalRepo, transaction)
    await settle(id, outcome, actorId, transaction)
  } else {
    if (input.decision === 'decline' && !input.comment?.trim()) throw badRequestError('Give a reason for declining the request')
    await settle(id, { status: input.decision === 'approve' ? 'approved' : 'declined' }, actorId, transaction)
  }
  return { success: true, status: (await redeploymentRequestData.employeeRedeploymentRequest.findByPk(id, { transaction }))!.status }
}

/** Cancel transfer by HR */
export const redeploymentCancelUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const request = await redeploymentRequestData.employeeRedeploymentRequest.findByPk(id, { transaction })
  if (!request) throw notFoundError('Redeployment request', id)
  if (!OPEN.includes(request.status)) throw conflictError('Only a request waiting for a decision can be cancelled')
  await cancelApproval({ entityType: REDEPLOYMENT_ENTITY, entityId: id, actorId }, approvalRepo, transaction)
  await request.update({ status: 'cancelled', updated_by: actorId }, { transaction })
  return { success: true }
}
