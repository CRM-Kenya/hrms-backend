import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import {
  mySqlRequisitionPolicyRepoPort,
  TRequisitionPolicyType,
} from '@/application/port/mysql/hrms/mySqlRequisitionPolicyRepoPort'
import {
  mySqlRequisitionRequestRepoPort,
  TApprovalStepCreate,
  TDateRange,
  TRequisitionListFilters,
} from '@/application/port/mysql/hrms/mySqlRequisitionRequestRepoPort'
import {
  PostApiV1HrmsRequisitionRequestsIdPaymentBody,
  PostApiV1HrmsRequisitionMyRequestsBody,
} from '@/domain/types/models/api.schemas'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrPolicyCustomField } from '@/infrastructure/orm/sqlize/models/HrPolicyCustomField'
import { RequisitionRequest } from '@/infrastructure/orm/sqlize/models/RequisitionRequest'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import {
  ensureRequisitionPolicy,
  formatRequisitionPolicy,
} from './requisitionPolicyUseCase'

type TRequestRepo = mySqlRequisitionRequestRepoPort<Transaction>
type TPolicyRepo = mySqlRequisitionPolicyRepoPort<Transaction>

export const REQUISITION_ENTITY = 'requisition_requests'
export const REQUISITION_MODULE_CODE = 'hrms.requisition'
const CODE_PREFIX: Record<TRequisitionPolicyType, string> = {
  expense: 'EXR',
  overtime: 'OTR',
  service: 'SRR',
}
const DATE = 'YYYY-MM-DD'

/** stores an uploaded file of an employee (folder = employee code) and returns its storage key */
export type TRequisitionUploader = (
  file: Express.Multer.File,
  folder: string,
) => Promise<string>

const fail = (statusCode: number, tag: string) =>
  new HttpError({ statusCode, message: { tag }, description: tag })
const badRequest = (tag: string) => fail(StatusCodes.BAD_REQUEST, tag)
const forbidden = (tag: string) => fail(StatusCodes.FORBIDDEN, tag)

const REPORTING_LINE_LABELS: Record<string, string> = {
  line_manager: 'Line Manager',
  hod: 'Head of Department',
  partner: 'Partner',
  director: 'Director',
  ceo: 'CEO',
}

/* -------------------------------------------------------------------------- */
/*                                   HELPERS                                  */
/* -------------------------------------------------------------------------- */

const ensureRequest = async (
  id: number,
  requestRepo: Pick<TRequestRepo, 'getSingle'>,
  transaction: Transaction,
) => {
  const request = await requestRepo.getSingle(id, transaction)
  if (!request) throw fail(StatusCodes.NOT_FOUND, 'Requisition not found')
  return request
}

const ensureEmployee = async (
  id: number,
  requestRepo: Pick<TRequestRepo, 'getEmployee'>,
  transaction: Transaction,
) => {
  const employee = await requestRepo.getEmployee(id, transaction)
  if (!employee) throw fail(StatusCodes.NOT_FOUND, 'Employee not found')
  return employee
}

const ensureHrAdmin = async (
  actorId: number,
  requestRepo: Pick<TRequestRepo, 'isHrAdmin'>,
  transaction: Transaction,
) => {
  if (!(await requestRepo.isHrAdmin(actorId, transaction)))
    throw forbidden('Only HR can perform this action')
}

/** current period of an expense interval (no interval / one off: since the beginning) */
export const intervalPeriod = (
  intervalType: string | undefined,
  today = dayjs(),
): TDateRange => {
  switch (intervalType) {
    case 'monthly':
      return {
        from: today.startOf('month').format(DATE),
        to: today.endOf('month').format(DATE),
      }
    case 'quarterly': {
      const start = today.startOf('month').subtract(today.month() % 3, 'month')
      return {
        from: start.format(DATE),
        to: start.add(2, 'month').endOf('month').format(DATE),
      }
    }
    case 'biannual': {
      const start = today
        .startOf('year')
        .add(today.month() < 6 ? 0 : 6, 'month')
      return {
        from: start.format(DATE),
        to: start.add(5, 'month').endOf('month').format(DATE),
      }
    }
    case 'annual':
      return {
        from: today.startOf('year').format(DATE),
        to: today.endOf('year').format(DATE),
      }
    default:
      return {}
  }
}

/** entitlement of the employee's paygrade under an expense policy (null = no limit configured) */
const paygradeLimit = (policy: HrPolicy, paygradeId: number | null) => {
  if (policy.apply_all_paygrades) return null
  const row = policy.hr_policy_designations?.find(
    (p) => p.designation_id === paygradeId,
  )
  if (!row) return null
  return {
    amount: row.amount === null ? null : Number(row.amount),
    min_amount: row.min_amount === null ? null : Number(row.min_amount),
    max_amount: row.max_amount === null ? null : Number(row.max_amount),
  }
}

/** expense balance shown to employees: entitlement (fixed amount or range maximum) minus pending / approved / paid requests */
const expenseBalance = async (
  policy: HrPolicy,
  employee: Employee,
  requestRepo: Pick<TRequestRepo, 'sumUsedAmount'>,
  transaction: Transaction,
) => {
  const detail = policy.hr_expense_policy_details?.[0]
  const limit = paygradeLimit(policy, employee.emp_designation_id ?? null)
  const entitled = limit
    ? detail?.amount_type === 'range'
      ? limit.max_amount
      : limit.amount
    : null
  const period = intervalPeriod(detail?.interval_type)
  const used = await requestRepo.sumUsedAmount(
    employee.id,
    policy.id,
    period,
    transaction,
  )
  return {
    period_start: period.from ?? null,
    period_end: period.to ?? null,
    entitled_amount: entitled,
    used_amount: used,
    balance_amount: entitled === null ? null : Math.max(0, entitled - used),
    min_amount:
      detail?.amount_type === 'range' ? limit?.min_amount ?? null : null,
    max_amount:
      detail?.amount_type === 'range' ? limit?.max_amount ?? null : null,
  }
}

const parseJson = <T>(
  value: string | null | undefined,
  fallback: T,
  field: string,
): T => {
  if (value === undefined || value === null || value === '') return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    throw badRequest(`${field} must be valid JSON`)
  }
}

/** checks the custom field answers and keeps a snapshot of each field label (labels may change later) */
const buildFormValues = (
  fields: HrPolicyCustomField[],
  answers: Record<string, unknown>,
  uploadedByField: Record<string, { name: string; path: string }[]>,
) =>
  [...fields]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((field) => {
      const key = String(field.id)
      const value =
        field.field_type === 'file' ? uploadedByField[key] ?? [] : answers[key]
      const empty =
        value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && !value.length)
      if (field.is_required && empty)
        throw badRequest(`${field.label} is required`)
      if (
        !empty &&
        field.field_type === 'number' &&
        Number.isNaN(Number(value))
      )
        throw badRequest(`${field.label} must be a number`)
      const options = Array.isArray(field.options)
        ? (field.options as string[])
        : []
      if (
        !empty &&
        options.length &&
        ['dropdown', 'radio'].includes(field.field_type) &&
        !options.includes(String(value))
      ) {
        throw badRequest(`${field.label}: choose one of the options`)
      }
      if (
        !empty &&
        options.length &&
        ['checkbox', 'multiple_option'].includes(field.field_type)
      ) {
        const chosen = Array.isArray(value)
          ? value.map(String)
          : [String(value)]
        if (chosen.some((v) => !options.includes(v)))
          throw badRequest(`${field.label}: choose from the options`)
      }
      return {
        field_id: field.id,
        label: field.label,
        field_type: field.field_type,
        value: empty ? null : value,
      }
    })

/** approvers of each workflow step resolved from the requester's reporting line (role steps stay open to any matching employee) */
const resolveSteps = async (
  workflowId: number,
  employee: Employee,
  requestRepo: Pick<TRequestRepo, 'getWorkflow' | 'getDepartmentHod'>,
  transaction: Transaction,
): Promise<TApprovalStepCreate[]> => {
  const workflow = await requestRepo.getWorkflow(workflowId, transaction)
  const steps = [...(workflow?.approval_workflow_steps ?? [])].sort(
    (a, b) => a.step_order - b.step_order,
  )
  const resolved: TApprovalStepCreate[] = []
  for (const [index, step] of steps.entries()) {
    let approverId: number | null = null
    let label = 'Approver'
    if (step.approver_type === 'employee') {
      approverId = step.employee_id
      label = 'Approver'
    } else if (step.approver_type === 'reporting_line') {
      label =
        REPORTING_LINE_LABELS[step.reporting_line_type ?? ''] ??
        'Reporting line'
      if (step.reporting_line_type === 'line_manager')
        approverId = employee.emp_direct_supervisor_name_id ?? null
      if (step.reporting_line_type === 'hod' && employee.emp_department_id) {
        approverId = await requestRepo.getDepartmentHod(
          employee.emp_department_id,
          transaction,
        )
      }
    } else {
      label = 'Admin'
    }
    // the requester never approves their own request
    if (approverId === employee.id) approverId = null
    resolved.push({
      workflow_step_id: step.id,
      step_order: index + 1,
      step_label: label,
      approver_id: approverId,
      is_optional: step.is_optional,
    })
  }
  return resolved
}

/** who can act on the current step: its approver, a matching employee of a role step, or HR */
const stepActors = async (
  step: ApprovalRequestStep,
  requestRepo: Pick<TRequestRepo, 'findRoleCandidates'>,
  transaction: Transaction,
) => {
  if (step.approver_id)
    return [
      {
        id: step.approver_id,
        employee_name: step.approver?.employee_name ?? '',
      },
    ]
  const role = step.workflow_step
  if (role?.approver_type === 'admin_role') {
    return requestRepo.findRoleCandidates(
      {
        department_id: role.department_id,
        designation_id: role.designation_id,
        job_role_id: role.job_role_id,
      },
      transaction,
    )
  }
  return []
}

const currentStep = (approval: ApprovalRequest | null) =>
  approval?.status === 'pending'
    ? approval.approval_request_steps?.find(
        (s) => s.step_order === approval.current_step_order,
      ) ?? null
    : null

const canDecide = async (
  request: RequisitionRequest,
  approval: ApprovalRequest | null,
  actorId: number,
  isHr: boolean,
  requestRepo: Pick<TRequestRepo, 'findRoleCandidates'>,
  transaction: Transaction,
) => {
  if (request.status !== 'pending') return false
  if (
    approval?.workflow?.maker_checker_enabled &&
    request.employee_id === actorId
  )
    return false
  if (isHr) return true
  const step = currentStep(approval)
  if (!step) return false
  return (await stepActors(step, requestRepo, transaction)).some(
    (a) => a.id === actorId,
  )
}

const isViewer = (
  request: RequisitionRequest,
  approval: ApprovalRequest | null,
  actorId: number,
) =>
  request.employee_id === actorId ||
  request.requisition_request_employees?.some(
    (e) => e.employee_id === actorId,
  ) ||
  approval?.approval_request_steps?.some(
    (s) => s.approver_id === actorId || s.acted_by === actorId,
  )

/** SLA of service requisitions: response / completion targets of the policy against the request timeline */
const slaMetrics = (request: RequisitionRequest) => {
  const service = request.policy?.hr_service_policy_details?.[0]
  const target =
    service?.sla_completion_hours ?? service?.sla_response_hours ?? null
  const start = dayjs(request.applied_at)
  const end = request.completed_at ? dayjs(request.completed_at) : dayjs()
  const elapsedMinutes = Math.max(0, end.diff(start, 'minute'))
  const percent = target
    ? Math.round((elapsedMinutes / (target * 60)) * 100)
    : null
  return {
    response_hours: service?.sla_response_hours ?? null,
    completion_hours: service?.sla_completion_hours ?? null,
    first_response_at: request.first_response_at,
    completed_at: request.completed_at,
    elapsed_minutes: elapsedMinutes,
    percent,
    status:
      percent === null
        ? 'not_set'
        : percent > 100
        ? 'breached'
        : percent >= 80
        ? 'at_risk'
        : request.completed_at
        ? 'met'
        : 'on_track',
  }
}

const GENDER_PRONOUN: Record<string, string> = { male: 'he', female: 'she' }

/** signed copy of an approved service requisition: policy content with the shortcodes filled in */
const renderLetter = async (
  request: RequisitionRequest,
  requestRepo: Pick<TRequestRepo, 'getEmployee' | 'getCurrentContract'>,
  transaction: Transaction,
) => {
  const service = request.policy?.hr_service_policy_details?.[0]
  if (
    !service?.require_signed_copy ||
    !service.content ||
    !['approved', 'paid'].includes(request.status)
  )
    return null
  const employee = await requestRepo.getEmployee(
    request.employee_id,
    transaction,
  )
  if (!employee) return null
  const contract = await requestRepo.getCurrentContract(
    request.employee_id,
    transaction,
  )
  const bank = employee.bankDetails?.[0]
  const gender = String(employee.emp_per_gender ?? '').toLowerCase()
  const formatDate = (value?: string | Date | null) =>
    value ? dayjs(value).format('DD MMM YYYY') : ''
  const values: Record<string, string> = {
    'Employee name': employee.employee_name ?? '',
    'Employee code': employee.code ?? '',
    Department: employee.empDepartment?.name ?? '',
    'Job role': employee.employeeJobRoles?.name ?? '',
    'Annual gross salary': contract?.annual_gross_salary
      ? Number(contract.annual_gross_salary).toLocaleString('en-KE')
      : '',
    Gender: employee.emp_per_gender ?? '',
    'Gender pronoun': GENDER_PRONOUN[gender] ?? 'they',
    Paygrade: employee.empDesignation?.name ?? '',
    'Employment start date': formatDate(
      contract?.employment_start_date ?? employee.emp_join_date,
    ),
    'Employee Full Name': [employee.employee_name].filter(Boolean).join(' '),
    "Today's Date": formatDate(new Date()),
    'Contract Type':
      contract?.contract_type ?? employee.emp_contract_type ?? '',
    'Employee Contract Expiry Date': formatDate(
      contract?.contract_end_date ?? employee.contract_end_date,
    ),
    'Employee Bank Name': bank?.banks?.name ?? '',
    'Employee Bank Account': bank?.account_no ?? '',
  }
  for (const entry of (request.form_values as
    | { label: string; value: unknown }[]
    | null) ?? []) {
    values[entry.label] = Array.isArray(entry.value)
      ? entry.value
          .map((v) =>
            typeof v === 'object' ? (v as { name?: string }).name : v,
          )
          .join(', ')
      : String(entry.value ?? '')
  }
  const escape = (text: string) =>
    text.replace(
      /[&<>"]/g,
      (ch) =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[
          ch
        ] as string),
    )
  return service.content.replace(/\{([^{}]+)\}/g, (match, key: string) =>
    key in values ? escape(values[key] ?? '') : match,
  )
}

/* -------------------------------------------------------------------------- */
/*                                ADMIN SIDE                                  */
/* -------------------------------------------------------------------------- */

export const requisitionRequestListUseCase = async (
  filters: TRequisitionListFilters,
  requestRepo: Pick<TRequestRepo, 'list'>,
  transaction: Transaction,
) => requestRepo.list(filters, transaction)

/** request details with approval steps, SLA metrics, signed letter and what the viewer can do */
export const getRequisitionRequestUseCase = async (
  id: number,
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    | 'getSingle'
    | 'getApproval'
    | 'isHrAdmin'
    | 'findRoleCandidates'
    | 'getEmployee'
    | 'getCurrentContract'
    | 'listComments'
  >,
  transaction: Transaction,
) => {
  const request = await ensureRequest(id, requestRepo, transaction)
  const approval = await requestRepo.getApproval(
    REQUISITION_ENTITY,
    id,
    transaction,
  )
  const isHr = await requestRepo.isHrAdmin(actorId, transaction)
  if (!isHr && !isViewer(request, approval, actorId)) {
    const step = currentStep(approval)
    const actors = step ? await stepActors(step, requestRepo, transaction) : []
    if (!actors.some((a) => a.id === actorId))
      throw forbidden('You cannot view this requisition')
  }

  const step = currentStep(approval)
  const pendingWith = step
    ? await stepActors(step, requestRepo, transaction)
    : []
  const isOwner = request.employee_id === actorId
  const expenseDetail = request.policy?.hr_expense_policy_details?.[0]
  const comments = await requestRepo.listComments(
    REQUISITION_ENTITY,
    id,
    transaction,
  )
  const json = request.toJSON() as RequisitionRequest & Record<string, unknown>

  return {
    ...json,
    attached_employees: (request.requisition_request_employees ?? []).map(
      (e) => e.employee,
    ),
    approval: approval
      ? {
          id: approval.id,
          status: approval.status,
          workflow: approval.workflow
            ? { id: approval.workflow.id, name: approval.workflow.name }
            : null,
          submitted_at: approval.submitted_at,
          completed_at: approval.completed_at,
          current_step_order: approval.current_step_order,
          comment_settings: approval.workflow
            ? {
                show_approval_comment: approval.workflow.show_approval_comment,
                approval_comment_required:
                  approval.workflow.approval_comment_required,
                show_decline_comment: approval.workflow.show_decline_comment,
                decline_comment_required:
                  approval.workflow.decline_comment_required,
              }
            : null,
          steps: (approval.approval_request_steps ?? []).map((s) => ({
            id: s.id,
            step_order: s.step_order,
            step_label: s.step_label,
            status: s.status,
            comment: s.comment,
            acted_at: s.acted_at,
            is_current: s.id === step?.id,
            approver: s.approver ?? null,
            acted_by: s.acted_by_ref ?? null,
            candidates: s.id === step?.id && !s.approver_id ? pendingWith : [],
          })),
        }
      : null,
    decision_mode: approval ? 'workflow' : 'hr',
    pending_with: pendingWith,
    sla: request.request_type === 'service' ? slaMetrics(request) : null,
    letter_html:
      request.request_type === 'service'
        ? await renderLetter(request, requestRepo, transaction)
        : null,
    comments_count: comments.length,
    can_decide: await canDecide(
      request,
      approval,
      actorId,
      isHr,
      requestRepo,
      transaction,
    ),
    can_pay:
      isHr &&
      request.status === 'approved' &&
      request.request_type !== 'service',
    can_decide_recall: isHr && request.recall_status === 'requested',
    can_recall:
      isOwner &&
      request.request_type === 'expense' &&
      ['pending', 'approved'].includes(request.status) &&
      ['none', 'declined'].includes(request.recall_status),
    can_cancel: isOwner && request.status === 'pending',
    can_confirm_receipt:
      isOwner &&
      request.status === 'paid' &&
      !request.receipt_confirmed_at &&
      Boolean(expenseDetail?.enable_confirm_receipt),
  }
}

export const requisitionDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    | 'getSingle'
    | 'getApproval'
    | 'isHrAdmin'
    | 'findRoleCandidates'
    | 'update'
    | 'updateApproval'
    | 'updateApprovalStep'
  >,
  transaction: Transaction,
) => {
  const request = await ensureRequest(id, requestRepo, transaction)
  if (request.status !== 'pending')
    throw badRequest(`This requisition is already ${request.status}`)
  const approval = await requestRepo.getApproval(
    REQUISITION_ENTITY,
    id,
    transaction,
  )
  const isHr = await requestRepo.isHrAdmin(actorId, transaction)
  if (
    approval?.workflow?.maker_checker_enabled &&
    request.employee_id === actorId
  )
    throw forbidden('You cannot approve your own requisition')
  if (
    !(await canDecide(
      request,
      approval,
      actorId,
      isHr,
      requestRepo,
      transaction,
    ))
  )
    throw forbidden('You are not the approver of this step')

  const approving = input.decision === 'approve'
  const comment = input.comment?.trim() || null
  const settings = approval?.workflow
  if (
    approving &&
    settings?.show_approval_comment &&
    settings.approval_comment_required &&
    !comment
  )
    throw badRequest('An approval comment is required')
  if (
    !approving &&
    (!settings ||
      (settings.show_decline_comment && settings.decline_comment_required)) &&
    !comment
  ) {
    throw badRequest('A reason for declining is required')
  }

  const now = new Date()
  const requestUpdate: Partial<RequisitionRequest> = request.first_response_at
    ? {}
    : { first_response_at: now }
  const step = currentStep(approval)

  if (approval && step) {
    await requestRepo.updateApprovalStep(
      step.id,
      {
        status: approving ? 'approved' : 'declined',
        comment,
        acted_by: actorId,
        acted_at: now,
        approver_id: step.approver_id ?? actorId,
      },
      transaction,
    )
    const next = approving
      ? approval.approval_request_steps?.find(
          (s) => s.step_order > step.step_order && s.status === 'pending',
        )
      : null
    if (next) {
      await requestRepo.updateApproval(
        approval.id,
        { current_step_order: next.step_order },
        transaction,
      )
      await requestRepo.update(id, requestUpdate, actorId, transaction)
      return { status: 'pending', next_step: next.step_label }
    }
    await requestRepo.updateApproval(
      approval.id,
      {
        status: approving ? 'approved' : 'declined',
        completed_at: now,
        current_step_order: null,
      },
      transaction,
    )
  }
  await requestRepo.update(
    id,
    {
      ...requestUpdate,
      status: approving ? 'approved' : 'declined',
      completed_at: now,
    },
    actorId,
    transaction,
  )
  return { status: approving ? 'approved' : 'declined' }
}

export const requisitionRecallDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    | 'getSingle'
    | 'isHrAdmin'
    | 'getApproval'
    | 'update'
    | 'updateApproval'
    | 'addComment'
  >,
  transaction: Transaction,
) => {
  await ensureHrAdmin(actorId, requestRepo, transaction)
  const request = await ensureRequest(id, requestRepo, transaction)
  if (request.recall_status !== 'requested')
    throw badRequest('There is no recall request on this requisition')
  const approving = input.decision === 'approve'
  if (approving) {
    const approval = await requestRepo.getApproval(
      REQUISITION_ENTITY,
      id,
      transaction,
    )
    if (approval?.status === 'pending')
      await requestRepo.updateApproval(
        approval.id,
        { status: 'cancelled', completed_at: new Date() },
        transaction,
      )
    await requestRepo.update(
      id,
      {
        status: 'recalled',
        recall_status: 'approved',
        completed_at: new Date(),
      },
      actorId,
      transaction,
    )
  } else {
    await requestRepo.update(
      id,
      { recall_status: 'declined' },
      actorId,
      transaction,
    )
  }
  if (input.comment?.trim()) {
    await requestRepo.addComment(
      REQUISITION_ENTITY,
      id,
      actorId,
      `Recall ${approving ? 'approved' : 'declined'}: ${input.comment.trim()}`,
      transaction,
    )
  }
  return {
    status: approving ? 'recalled' : request.status,
    recall_status: approving ? 'approved' : 'declined',
  }
}

export const requisitionPaymentUseCase = async (
  id: number,
  input: PostApiV1HrmsRequisitionRequestsIdPaymentBody,
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    'getSingle' | 'isHrAdmin' | 'createTransaction' | 'update'
  >,
  transaction: Transaction,
) => {
  await ensureHrAdmin(actorId, requestRepo, transaction)
  const request = await ensureRequest(id, requestRepo, transaction)
  if (request.request_type === 'service')
    throw badRequest('Service requisitions are not paid')
  if (request.status !== 'approved')
    throw badRequest('Only an approved requisition can be paid')
  const record = await requestRepo.createTransaction(
    {
      requisition_request_id: id,
      amount: input.amount,
      currency_id: input.currency_id,
      exchange_rate: input.exchange_rate ?? null,
      payment_method: input.payment_method,
      payment_reference: input.payment_reference?.trim() || null,
      effective_month: input.effective_month || null,
      paid_at: input.paid_at ? dayjs(input.paid_at).toDate() : new Date(),
      status: 'paid',
    },
    actorId,
    transaction,
  )
  await requestRepo.update(id, { status: 'paid' }, actorId, transaction)
  return { success: true, transaction_id: record.id }
}

export const requisitionTransactionListUseCase = async (
  filters: {
    page: number
    pageSize: number
    search?: string
    payment_method?: string
    from?: string
    to?: string
  },
  requestRepo: Pick<TRequestRepo, 'listTransactions'>,
  transaction: Transaction,
) => requestRepo.listTransactions(filters, transaction)

const ensureCommenter = async (
  id: number,
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    'getSingle' | 'getApproval' | 'isHrAdmin' | 'findRoleCandidates'
  >,
  transaction: Transaction,
) => {
  const request = await ensureRequest(id, requestRepo, transaction)
  const approval = await requestRepo.getApproval(
    REQUISITION_ENTITY,
    id,
    transaction,
  )
  if (
    isViewer(request, approval, actorId) ||
    (await requestRepo.isHrAdmin(actorId, transaction))
  )
    return
  const step = currentStep(approval)
  if (
    step &&
    (await stepActors(step, requestRepo, transaction)).some(
      (a) => a.id === actorId,
    )
  )
    return
  throw forbidden('You cannot comment on this requisition')
}

export const requisitionCommentListUseCase = async (
  id: number,
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    | 'getSingle'
    | 'getApproval'
    | 'isHrAdmin'
    | 'findRoleCandidates'
    | 'listComments'
  >,
  transaction: Transaction,
) => {
  await ensureCommenter(id, actorId, requestRepo, transaction)
  return requestRepo.listComments(REQUISITION_ENTITY, id, transaction)
}

export const requisitionCommentAddUseCase = async (
  id: number,
  comment: string,
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    | 'getSingle'
    | 'getApproval'
    | 'isHrAdmin'
    | 'findRoleCandidates'
    | 'addComment'
  >,
  transaction: Transaction,
) => {
  await ensureCommenter(id, actorId, requestRepo, transaction)
  const saved = await requestRepo.addComment(
    REQUISITION_ENTITY,
    id,
    actorId,
    comment.trim(),
    transaction,
  )
  return { success: true, id: saved.id }
}

export const requisitionDashboardUseCase = async (
  range: TDateRange,
  requestRepo: Pick<TRequestRepo, 'dashboard'>,
  transaction: Transaction,
) => {
  const data = await requestRepo.dashboard(range, transaction)
  const countOf = (type: string) =>
    data.counts
      .filter((c) => c.request_type === type)
      .reduce((sum, c) => sum + c.total, 0)
  return {
    widgets: {
      expense_requests: countOf('expense'),
      overtime_requests: countOf('overtime'),
      service_requests: countOf('service'),
      transactions: data.transactions.total,
      transaction_amount: data.transactions.amount,
    },
    status_counts: data.counts,
    requests_per_policy: data.per_policy,
    amount_per_month: data.amount_per_month,
    expense_departments: data.departments,
  }
}

/* -------------------------------------------------------------------------- */
/*                               EMPLOYEE SIDE                                */
/* -------------------------------------------------------------------------- */

const audienceOf = (employee: Employee) => ({
  designation_id: employee.emp_designation_id ?? null,
  department_id: employee.emp_department_id ?? null,
  employment_status: employee.employment_status ?? null,
  organization_id: employee.emp_doc_sponsor_id ? Number(employee.emp_doc_sponsor_id) : null,
})

/** policies the employee can raise; expense policies show the balance when the policy allows it */
export const myRequisitionPoliciesUseCase = async (
  policyType: TRequisitionPolicyType,
  actorId: number,
  policyRepo: Pick<TPolicyRepo, 'listAvailable'>,
  requestRepo: Pick<TRequestRepo, 'getEmployee' | 'sumUsedAmount'>,
  transaction: Transaction,
) => {
  const employee = await ensureEmployee(actorId, requestRepo, transaction)
  const policies = await policyRepo.listAvailable(
    policyType,
    audienceOf(employee),
    transaction,
  )
  const result = []
  for (const policy of policies) {
    const formatted = formatRequisitionPolicy(policy)
    const showBalance =
      policyType === 'expense' &&
      Boolean(policy.hr_expense_policy_details?.[0]?.show_balance_to_employee)
    const limit =
      policyType === 'expense'
        ? paygradeLimit(policy, employee.emp_designation_id ?? null)
        : null
    result.push({
      id: policy.id,
      code: policy.code,
      title: policy.title,
      description: policy.description,
      policy_type: policy.policy_type,
      require_proof: policy.require_proof,
      expense: formatted.expense,
      service: formatted.service
        ? {
            allow_attach_employees: formatted.service.allow_attach_employees,
            require_signed_copy: formatted.service.require_signed_copy,
          }
        : null,
      currencies: formatted.currencies,
      custom_fields: formatted.custom_fields,
      limit,
      balance: showBalance
        ? await expenseBalance(policy, employee, requestRepo, transaction)
        : null,
    })
  }
  return result
}

export const myRequisitionListUseCase = async (
  filters: Omit<TRequisitionListFilters, 'employee_id'>,
  actorId: number,
  requestRepo: Pick<TRequestRepo, 'list'>,
  transaction: Transaction,
) => requestRepo.list({ ...filters, employee_id: actorId }, transaction)

export const myRequisitionCreateUseCase = async (
  input: PostApiV1HrmsRequisitionMyRequestsBody,
  files: Express.Multer.File[],
  actorId: number,
  uploader: TRequisitionUploader,
  policyRepo: Pick<TPolicyRepo, 'getSingle' | 'listAvailable'>,
  requestRepo: Pick<
    TRequestRepo,
    | 'getEmployee'
    | 'sumUsedAmount'
    | 'findExistingEmployeeIds'
    | 'create'
    | 'update'
    | 'saveAttachedEmployees'
    | 'getModuleId'
    | 'getWorkflow'
    | 'getDepartmentHod'
    | 'createApproval'
    | 'list'
  >,
  transaction: Transaction,
) => {
  const employee = await ensureEmployee(actorId, requestRepo, transaction)
  const policyId = Number(input.policy_id)
  const policy = await ensureRequisitionPolicy(
    policyId,
    policyRepo,
    transaction,
  )
  const type = policy.policy_type as TRequisitionPolicyType
  const available = await policyRepo.listAvailable(
    type,
    audienceOf(employee),
    transaction,
  )
  if (!available.some((p) => p.id === policyId))
    throw forbidden('This requisition policy is not available to you')

  const amount =
    input.amount === undefined ||
    input.amount === null ||
    (input.amount as unknown) === ''
      ? null
      : Number(input.amount)
  const currencyId = input.currency_id ? Number(input.currency_id) : null
  const generalFiles = files.filter((f) => !f.fieldname.startsWith('field_'))
  const expense = policy.hr_expense_policy_details?.[0]
  const service = policy.hr_service_policy_details?.[0]
  let finalCurrencyId: number | null = null

  if (type === 'expense') {
    if (!amount || amount <= 0) throw badRequest('Enter the amount')
    // default currency = the first one attached to the policy
    const attached = [...(policy.hr_policy_currencies ?? [])]
      .sort((a, b) => a.id - b.id)
      .map((c) => c.currency_id)
    finalCurrencyId = currencyId ?? attached[0] ?? null
    if (currencyId && attached.length && !attached.includes(currencyId))
      throw badRequest('This currency is not attached to the policy')
    const limit = paygradeLimit(policy, employee.emp_designation_id ?? null)
    if (limit && expense?.amount_type === 'range') {
      if (limit.min_amount !== null && amount < limit.min_amount)
        throw badRequest(
          `The minimum amount is ${limit.min_amount.toLocaleString()}`,
        )
      if (limit.max_amount !== null && amount > limit.max_amount)
        throw badRequest(
          `The maximum amount is ${limit.max_amount.toLocaleString()}`,
        )
    }
    if (limit && expense?.amount_type !== 'range' && limit.amount !== null) {
      const used = await requestRepo.sumUsedAmount(
        employee.id,
        policyId,
        intervalPeriod(expense?.interval_type),
        transaction,
      )
      if (used + amount > limit.amount)
        throw badRequest(
          `The amount is above your balance of ${Math.max(
            0,
            limit.amount - used,
          ).toLocaleString()}`,
        )
    }
    if (expense?.interval_type === 'one_off') {
      const previous = await requestRepo.list(
        { employee_id: actorId, policy_id: policyId, page: 1, pageSize: 50 },
        transaction,
      )
      if (
        previous.rows.some(
          (r) => !['declined', 'cancelled', 'recalled'].includes(r.status),
        )
      ) {
        throw badRequest(
          'This is a one-off requisition and you have already raised it',
        )
      }
    }
  }
  if (type === 'overtime') {
    if (!input.request_date) throw badRequest('Choose the overtime date')
    if (!input.overtime_hours || Number(input.overtime_hours) <= 0)
      throw badRequest('Enter the overtime hours')
  }
  if (type !== 'service' && policy.require_proof && !generalFiles.length)
    throw badRequest('Attach a supporting document')

  const employeeIds = [
    ...new Set(
      parseJson<number[]>(input.employee_ids, [], 'employee_ids').map(Number),
    ),
  ].filter((id) => id && id !== actorId)
  if (
    employeeIds.length &&
    !(type === 'service' && service?.allow_attach_employees)
  )
    throw badRequest('This policy does not allow attaching employees')
  const existing = new Set(
    await requestRepo.findExistingEmployeeIds(employeeIds, transaction),
  )
  const missing = employeeIds.filter((id) => !existing.has(id))
  if (missing.length)
    throw badRequest(`Invalid employee id(s): ${missing.join(', ')}`)

  const folder = String(employee.code ?? employee.id)
  const upload = async (list: Express.Multer.File[]) => {
    const stored = []
    for (const file of list)
      stored.push({
        name: file.originalname,
        path: await uploader(file, folder),
      })
    return stored
  }
  // only active custom fields are loaded with the policy
  const fields = policy.hr_policy_custom_fields ?? []
  const uploadedByField: Record<string, { name: string; path: string }[]> = {}
  for (const field of fields.filter((f) => f.field_type === 'file')) {
    const fieldFiles = files.filter((f) => f.fieldname === `field_${field.id}`)
    if (fieldFiles.length)
      uploadedByField[String(field.id)] = await upload(fieldFiles)
  }
  const formValues =
    type === 'service'
      ? buildFormValues(
          fields,
          parseJson<Record<string, unknown>>(
            input.form_values,
            {},
            'form_values',
          ),
          uploadedByField,
        )
      : null
  const attachments = await upload(generalFiles)

  const request = await requestRepo.create(
    {
      request_type: type,
      policy_id: policyId,
      employee_id: actorId,
      amount: type === 'service' ? null : amount,
      currency_id: type === 'expense' ? finalCurrencyId : currencyId,
      description: input.description?.trim() || null,
      form_values: formValues,
      attachments: attachments.length ? attachments : null,
      request_date: input.request_date || null,
      overtime_hours: type === 'overtime' ? Number(input.overtime_hours) : null,
      status: 'pending',
      applied_at: new Date(),
    },
    actorId,
    transaction,
  )
  await requestRepo.update(
    request.id,
    { code: `${CODE_PREFIX[type]}-${String(request.id).padStart(5, '0')}` },
    undefined,
    transaction,
  )
  await requestRepo.saveAttachedEmployees(request.id, employeeIds, transaction)

  if (policy.approval_workflow_id) {
    const steps = await resolveSteps(
      policy.approval_workflow_id,
      employee,
      requestRepo,
      transaction,
    )
    const moduleId = await requestRepo.getModuleId(
      REQUISITION_MODULE_CODE,
      transaction,
    )
    if (steps.length && moduleId) {
      await requestRepo.createApproval(
        {
          workflow_id: policy.approval_workflow_id,
          module_id: moduleId,
          entity_type: REQUISITION_ENTITY,
          entity_id: request.id,
          policy_id: policyId,
          requester_id: actorId,
          initiated_by: actorId,
          current_step_order: 1,
          submitted_at: new Date(),
        },
        steps,
        actorId,
        transaction,
      )
    }
  }
  return { success: true, id: request.id }
}

const ensureOwnRequest = async (
  id: number,
  actorId: number,
  requestRepo: Pick<TRequestRepo, 'getSingle'>,
  transaction: Transaction,
) => {
  const request = await ensureRequest(id, requestRepo, transaction)
  if (request.employee_id !== actorId)
    throw forbidden('This is not your requisition')
  return request
}

export const myRequisitionRecallUseCase = async (
  id: number,
  reason: string,
  actorId: number,
  requestRepo: Pick<TRequestRepo, 'getSingle' | 'update'>,
  transaction: Transaction,
) => {
  const request = await ensureOwnRequest(id, actorId, requestRepo, transaction)
  if (request.request_type !== 'expense')
    throw badRequest('Only expense requisitions can be recalled')
  if (!['pending', 'approved'].includes(request.status))
    throw badRequest(`A ${request.status} requisition cannot be recalled`)
  if (request.recall_status === 'requested')
    throw badRequest('A recall request is already pending')
  await requestRepo.update(
    id,
    {
      recall_status: 'requested',
      recall_reason: reason.trim(),
      recall_requested_at: new Date(),
    },
    actorId,
    transaction,
  )
  return { success: true }
}

export const myRequisitionCancelUseCase = async (
  id: number,
  actorId: number,
  requestRepo: Pick<
    TRequestRepo,
    'getSingle' | 'update' | 'getApproval' | 'updateApproval'
  >,
  transaction: Transaction,
) => {
  const request = await ensureOwnRequest(id, actorId, requestRepo, transaction)
  if (request.status !== 'pending')
    throw badRequest('Only a pending requisition can be cancelled')
  const approval = await requestRepo.getApproval(
    REQUISITION_ENTITY,
    id,
    transaction,
  )
  if (approval?.status === 'pending')
    await requestRepo.updateApproval(
      approval.id,
      { status: 'cancelled', completed_at: new Date() },
      transaction,
    )
  await requestRepo.update(
    id,
    { status: 'cancelled', completed_at: new Date() },
    actorId,
    transaction,
  )
  return { success: true }
}

export const myRequisitionConfirmReceiptUseCase = async (
  id: number,
  actorId: number,
  requestRepo: Pick<TRequestRepo, 'getSingle' | 'update'>,
  transaction: Transaction,
) => {
  const request = await ensureOwnRequest(id, actorId, requestRepo, transaction)
  if (request.status !== 'paid')
    throw badRequest('Only a paid requisition can be confirmed')
  if (!request.policy?.hr_expense_policy_details?.[0]?.enable_confirm_receipt)
    throw badRequest('This policy does not ask for receipt confirmation')
  if (request.receipt_confirmed_at)
    throw badRequest('Receipt is already confirmed')
  await requestRepo.update(
    id,
    { receipt_confirmed_at: new Date() },
    actorId,
    transaction,
  )
  return { success: true }
}
