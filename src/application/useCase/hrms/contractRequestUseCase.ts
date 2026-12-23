import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { badRequestError, conflictError, notFoundError } from '@/application/useCase/hrms/employeeCommon'
import type { EmployeeContractRequest } from '@/infrastructure/orm/sqlize/models/EmployeeContractRequest'
import { mySqlContractRequestDataRepository as contractRequestData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlContractRequestDataRepository'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlRedeploymentRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlRedeploymentRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { approveStep, cancelApproval, declineStep, startApproval, TApprovalOutcome } from '@/application/useCase/hrms/approvalEngine'
import { sendHrNotification } from '@/application/useCase/hrms/hrNotificationUseCase'

export const CONTRACT_REQUEST_MODULE_CODE = 'hrms.hris.contract_request'
export const CONTRACT_REQUEST_ENTITY = 'employee_contract_request'
const WORKFLOW_KEY = 'contract_request.approval_workflow'
const approvalRepo = MySqlApprovalRequestRepository
const settingsRepo = MySqlRedeploymentRepository

/** HRIS > Contract requests: the approval workflow of the requests (none = HR decides directly) */
export const contractRequestSettingsGetUseCase = async (transaction: Transaction) => {
  const moduleId = await settingsRepo.findModuleIdByCode(CONTRACT_REQUEST_MODULE_CODE, transaction)
  const rows = moduleId ? await settingsRepo.listSettings(moduleId, transaction) : []
  return { approval_workflow_id: rows.find((r) => r.setting_key === WORKFLOW_KEY)?.approval_workflow_id ?? null }
}

export const contractRequestSettingsSaveUseCase = async (input: { approval_workflow_id?: number | null }, userId: number | undefined, transaction: Transaction) => {
  const moduleId = await settingsRepo.findModuleIdByCode(CONTRACT_REQUEST_MODULE_CODE, transaction)
  if (!moduleId) throw badRequestError('Module is not configured', `Module ${CONTRACT_REQUEST_MODULE_CODE} is missing: run db/hris_requests_setup.sql`)
  const workflowId = input.approval_workflow_id ?? null
  if (workflowId && !(await settingsRepo.isWorkflowActive(workflowId, transaction))) throw badRequestError('The approval workflow is not active', `Workflow ${workflowId} is not active`)
  await settingsRepo.upsertSetting(moduleId, { setting_key: WORKFLOW_KEY, setting_value: null, value_type: 'string', approval_workflow_id: workflowId, description: 'Contract update / extension request approval workflow' }, userId, transaction)
  return { success: true }
}

type TStatus = EmployeeContractRequest['status']
type TType = EmployeeContractRequest['request_type']

const STATUS_LABELS: Record<TStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
  effected: 'Effected',
}
const TYPES: TType[] = ['update', 'extension']
const EMPLOYEE_ATTRS = ['id', 'code', 'employee_name', 'contract_end_date', 'emp_direct_supervisor_name_id']

type TLoaded = EmployeeContractRequest & { created_at?: Date }

const include = [
  { model: contractRequestData.employee, as: 'employee', attributes: EMPLOYEE_ATTRS },
  { model: contractRequestData.employee, as: 'proposed_supervisor', attributes: ['id', 'code', 'employee_name'] },
]

const shape = async (rows: TLoaded[], transaction: Transaction) => {
  const supervisorIds = [...new Set(rows.map((r) => r.employee?.emp_direct_supervisor_name_id).filter((id): id is number => Boolean(id)))]
  const supervisors = supervisorIds.length
    ? await contractRequestData.employee.findAll({ where: { id: { [Op.in]: supervisorIds } }, attributes: ['id', 'employee_name'], transaction })
    : []
  const names = new Map(supervisors.map((s) => [s.id, s.employee_name]))
  return rows.map((r) => {
    const currentSupervisorId = r.employee?.emp_direct_supervisor_name_id ?? null
    return {
      id: r.id,
      code: r.code ?? `CRQ${String(r.id).padStart(6, '0')}`,
      request_type: r.request_type,
      status: r.status,
      status_text: STATUS_LABELS[r.status],
      employee: r.employee ? { id: r.employee.id, code: r.employee.code, employee_name: r.employee.employee_name } : null,
      current_end_date: r.employee?.contract_end_date ?? null,
      proposed_end_date: r.proposed_end_date,
      current_supervisor: currentSupervisorId ? { id: currentSupervisorId, name: names.get(currentSupervisorId) ?? '' } : null,
      proposed_supervisor: r.proposed_supervisor ? { id: r.proposed_supervisor.id, name: r.proposed_supervisor.employee_name } : null,
      details: r.details,
      created_at: r.created_at ?? null,
    }
  })
}

export const contractRequestListUseCase = async (
  query: { page: number; pageSize: number; search?: string; status?: string; type?: string },
  transaction: Transaction,
) => {
  const and: WhereOptions[] = []
  if (query.status && (Object.keys(STATUS_LABELS) as string[]).includes(query.status)) and.push({ status: query.status })
  if (query.type && (TYPES as string[]).includes(query.type)) and.push({ request_type: query.type })
  const term = query.search?.trim()
  if (term) {
    and.push({ [Op.or]: [{ '$employee.employee_name$': { [Op.like]: `%${term}%` } }, { '$employee.code$': { [Op.like]: `%${term}%` } }] })
  }
  const result = await contractRequestData.employeeContractRequest.findAndCountAll({
    where: and.length ? { [Op.and]: and } : undefined,
    include,
    order: [['id', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
    subQuery: false,
    transaction,
  })
  return { count: result.count, rows: await shape(result.rows as TLoaded[], transaction) }
}

export const contractRequestGetUseCase = async (id: number, transaction: Transaction) => {
  const request = (await contractRequestData.employeeContractRequest.findByPk(id, { include, transaction })) as TLoaded | null
  if (!request) throw notFoundError('Contract request', id)
  return (await shape([request], transaction))[0]
}

export type TContractRequestInput = {
  employee_id: number
  request_type: TType
  proposed_end_date?: string | null
  proposed_supervisor_id?: number | null
  details?: string | null
}

/** HR records a contract update (new supervisor / terms) or an extension (new end date) that is decided on the request page */
export const contractRequestCreateUseCase = async (input: TContractRequestInput, actorId: number, transaction: Transaction) => {
  const employee = await contractRequestData.employee.findByPk(input.employee_id, { attributes: EMPLOYEE_ATTRS.concat('is_active'), transaction })
  if (!employee || !employee.is_active) throw badRequestError('Employee not found or already exited')
  if (await contractRequestData.employeeContractRequest.count({ where: { employee_id: input.employee_id, request_type: input.request_type, status: 'pending' }, transaction })) {
    throw conflictError(`The employee already has a ${input.request_type} request waiting for a decision`)
  }
  const details = input.details?.trim() || null
  if (input.request_type === 'extension') {
    if (!input.proposed_end_date) throw badRequestError('Enter the new contract end date')
    if (!employee.contract_end_date) throw badRequestError('This employee has no contract end date to extend')
    if (!dayjs(input.proposed_end_date).isAfter(dayjs(employee.contract_end_date), 'day')) {
      throw badRequestError('The new end date must be after the current contract end date')
    }
  } else {
    if (!input.proposed_supervisor_id && !details) throw badRequestError('Choose a new supervisor or describe the change')
    if (input.proposed_supervisor_id) {
      if (input.proposed_supervisor_id === input.employee_id) throw badRequestError('An employee cannot be their own supervisor')
      if (!(await contractRequestData.employee.count({ where: { id: input.proposed_supervisor_id, is_active: 1 }, transaction }))) throw badRequestError('Supervisor not found')
    }
  }
  const contract = await contractRequestData.employeeContract.findOne({ where: { employee_id: input.employee_id, is_current: 1, is_active: 1 }, attributes: ['id'], transaction })
  const created = await contractRequestData.employeeContractRequest.create(
    {
      employee_id: input.employee_id,
      contract_id: contract?.id ?? null,
      request_type: input.request_type,
      proposed_end_date: input.request_type === 'extension' ? input.proposed_end_date : null,
      proposed_supervisor_id: input.request_type === 'update' ? input.proposed_supervisor_id ?? null : null,
      details,
      status: 'pending',
      created_by: actorId,
    } as never,
    { transaction },
  )
  await created.update({ code: `CRQ${String(created.id).padStart(6, '0')}` }, { transaction })
  const { approval_workflow_id: workflowId } = await contractRequestSettingsGetUseCase(transaction)
  if (workflowId) {
    const outcome = await startApproval(
      { moduleCode: CONTRACT_REQUEST_MODULE_CODE, entityType: CONTRACT_REQUEST_ENTITY, entityId: created.id, workflowId, policyId: null, requesterId: input.employee_id, initiatedBy: actorId },
      approvalRepo,
      transaction,
    )
    await settle(created, outcome, actorId, transaction)
  }
  return { success: true, id: created.id }
}

/** Approving applies the change: the new end date (also on the current contract record) or the new supervisor */
const effect = async (request: EmployeeContractRequest, actorId: number, transaction: Transaction) => {
  if (request.request_type === 'extension' && request.proposed_end_date) {
    await contractRequestData.employee.update({ contract_end_date: request.proposed_end_date, updated_by: actorId }, { where: { id: request.employee_id }, transaction })
    await contractRequestData.employeeContract.update(
      { contract_end_date: request.proposed_end_date, updated_by: actorId } as never,
      { where: { employee_id: request.employee_id, is_current: 1, is_active: 1 }, transaction },
    )
  }
  if (request.request_type === 'update' && request.proposed_supervisor_id) {
    // the old position is kept in the employee history, like a redeployment does
    const employee = await contractRequestData.employee.findByPk(request.employee_id, { transaction })
    if (employee) {
      await contractRequestData.employeesHistory.create(
        {
          emp_id: employee.id,
          designation_id: employee.emp_designation_id ?? null,
          department_id: employee.emp_department_id,
          supervisor_id: employee.emp_direct_supervisor_name_id ?? null,
          basic_salary: employee.emp_basic_salary ?? null,
          gross_salary: employee.emp_gross_salary ?? null,
          effective_end_date: dayjs().format('YYYY-MM-DD'),
          change_type: 'other',
          created_by: actorId,
        } as never,
        { transaction },
      )
    }
    await contractRequestData.employee.update(
      { emp_direct_supervisor_name_id: request.proposed_supervisor_id, updated_by: actorId },
      { where: { id: request.employee_id }, transaction },
    )
  }
  await request.update({ status: 'effected', updated_by: actorId }, { transaction })
  await notifyEmployee('contract.request.effected', request, actorId, transaction)
}

const notifyEmployee = async (eventKey: string, request: EmployeeContractRequest, actorId: number, transaction: Transaction) => {
  const actor = await contractRequestData.employee.findByPk(actorId, { attributes: ['employee_name'], transaction })
  await sendHrNotification(
    {
      eventKey,
      recipientIds: [request.employee_id],
      entityId: request.id,
      code: request.code,
      modulePath: '/hrms/hris/contract-requests',
      createdBy: actorId,
      replacements: { '#RequestType': request.request_type, '#Code': request.code, '#UserName': actor?.employee_name },
    },
    MySqlHrNotificationRepository,
    transaction,
  )
}

/** the workflow decided: approved changes the contract, declined closes the request */
const settle = async (request: EmployeeContractRequest, outcome: Pick<TApprovalOutcome, 'status'>, actorId: number, transaction: Transaction) => {
  if (outcome.status === 'approved') await effect(request, actorId, transaction)
  else if (outcome.status === 'declined') {
    await request.update({ status: 'declined', updated_by: actorId }, { transaction })
    await notifyEmployee('contract.request.declined', request, actorId, transaction)
  }
}

export const contractRequestDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const request = await contractRequestData.employeeContractRequest.findByPk(id, { transaction })
  if (!request) throw notFoundError('Contract request', id)
  if (request.status !== 'pending') throw badRequestError('Only a request waiting for a decision can be approved or declined')
  // a request that went through an approval workflow is decided by its approvers, step by step
  const approval = await approvalRepo.getCurrent(CONTRACT_REQUEST_ENTITY, id, transaction)
  if (approval?.status === 'pending') {
    const entity = { entityType: CONTRACT_REQUEST_ENTITY, entityId: id, actorId, comment: input.comment }
    const outcome = input.decision === 'approve' ? await approveStep(entity, approvalRepo, transaction) : await declineStep(entity, approvalRepo, transaction)
    await settle(request, outcome, actorId, transaction)
    return { success: true, status: (await contractRequestData.employeeContractRequest.findByPk(id, { transaction }))!.status }
  }
  if (input.decision === 'approve') {
    await effect(request, actorId, transaction)
    return { success: true, status: 'effected' as const }
  }
  const reason = input.comment?.trim()
  if (!reason) throw badRequestError('Give a reason for declining the request')
  await request.update({ status: 'declined', details: [request.details, `Declined: ${reason}`].filter(Boolean).join('\n'), updated_by: actorId }, { transaction })
  await notifyEmployee('contract.request.declined', request, actorId, transaction)
  return { success: true, status: 'declined' as const }
}

export const contractRequestCancelUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const request = await contractRequestData.employeeContractRequest.findByPk(id, { transaction })
  if (!request) throw notFoundError('Contract request', id)
  if (request.status !== 'pending') throw conflictError('Only a request waiting for a decision can be cancelled')
  await cancelApproval({ entityType: CONTRACT_REQUEST_ENTITY, entityId: id, actorId }, approvalRepo, transaction)
  await request.update({ status: 'cancelled', updated_by: actorId }, { transaction })
  return { success: true }
}
