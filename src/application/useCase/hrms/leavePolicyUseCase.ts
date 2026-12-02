import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TModelsArray, TModuleIncludedWithNested, TSort, TWhereClause } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsLeavePoliciesBody,
  PostApiV1HrmsLeavePoliciesBodyNotificationsItem,
  PostApiV1HrmsLeavePoliciesBodyPaygradesItem,
  PutApiV1HrmsLeavePoliciesIdBody,
  PutApiV1HrmsLeavePoliciesIdStatusBody,
  GetApiV1HrmsLeavePaygradesParams,
  GetApiV1HrmsLeavePoliciesParams,
} from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import {
  mySqlLeavePolicyRepoPort,
  TLeavePolicyDetail,
  TLeavePolicyHeader,
} from '@/application/port/mysql/hrms/mySqlLeavePolicyRepoPort'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { MPaygrade } from '@/infrastructure/orm/sqlize/models/MPaygrade'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '@/application/services/bulkUpload/bulkUploadService'
import { TBulkUploadColumn, TBulkUploadFile, TBulkUploadRow } from '@/application/services/bulkUpload/bulkUploadTypes'
import { badRequestError, conflictError, LEAVE_MODULE_CODES, notFoundError, TPaged } from './leaveCommon'

type TPolicyBody = PostApiV1HrmsLeavePoliciesBody | PutApiV1HrmsLeavePoliciesIdBody
type TPolicyRepo = mySqlLeavePolicyRepoPort<Transaction>

export type TNormalizedLeavePolicy = {
  header: TLeavePolicyHeader
  detail: TLeavePolicyDetail
  leaveTypeId: number | null
  paygrades: PostApiV1HrmsLeavePoliciesBodyPaygradesItem[]
  notifications: PostApiV1HrmsLeavePoliciesBodyNotificationsItem[]
}

const flag = (value: number | boolean | null | undefined, fallback = 0) => (value === undefined || value === null ? fallback : value ? 1 : 0)

/**
 * Applies the Information step rules: sub-options are cleared when their parent toggle is off and
 * the values a toggle needs are required. Pure function (no database access).
 */
export const normalizeLeavePolicy = (input: TPolicyBody): TNormalizedLeavePolicy => {
  const title = input.title?.trim()
  const description = input.description?.trim()
  if (!title) throw badRequestError('Leave policy name is required')
  if (title.length > 50) throw badRequestError('Leave policy name must not exceed 50 characters')
  if (!description) throw badRequestError('Leave policy description is required')
  if (description.length > 250) throw badRequestError('Leave policy description must not exceed 250 characters')

  const isSplittable = flag(input.is_splittable)
  const isAccrued = flag(input.is_accrued)
  const isProrated = flag(input.is_prorated)
  const hasLos = flag(input.has_los_eligibility)
  const limitApplications = flag(input.limit_applications)
  const paymentEnabled = flag(input.payment_method_enabled)
  const disableRelief = flag(input.disable_relief_officer)
  const applyAllPaygrades = flag(input.apply_all_paygrades)

  if (hasLos && (!input.los_operator || input.los_months === undefined || input.los_months === null)) {
    throw badRequestError('Length of service operator and months are required')
  }
  if (isProrated && !input.prorate_basis) throw badRequestError('Select how to prorate the policy')
  if (limitApplications && (!input.limit_period || !input.limit_count)) {
    throw badRequestError('Limit period and number of applications are required')
  }
  if (paymentEnabled && !input.payment_integration) throw badRequestError('Select the leave payment method')

  const paygrades = input.paygrades ?? []
  const paygradeIds = paygrades.map((p) => p.paygrade_id)
  if (new Set(paygradeIds).size !== paygradeIds.length) throw badRequestError('A paygrade is selected more than once')
  if (!applyAllPaygrades && !paygrades.length) {
    throw badRequestError('Select at least one paygrade or apply the policy to all paygrades')
  }

  const notifications = (input.notifications ?? []).map((notification, index) => {
    for (const recipient of notification.recipients ?? []) {
      if (['employee', 'department', 'designation', 'job_role'].includes(recipient.target_type) && !recipient.target_id) {
        throw badRequestError(`Notification ${index + 1}: select the ${recipient.target_type.replace('_', ' ')}`)
      }
    }
    if (!notification.recipients?.length) throw badRequestError(`Notification ${index + 1}: select at least one recipient`)
    return {
      ...notification,
      is_enabled: flag(notification.is_enabled, 1),
      notify_via_email: flag(notification.notify_via_email, 1),
      notify_in_app: flag(notification.notify_in_app, 1),
      days_offset: notification.days_offset ?? 0,
      offset_direction: notification.offset_direction ?? 'before',
      send_time: notification.send_time || null,
      recipients: notification.recipients.map((r) => ({
        target_type: r.target_type,
        target_id: ['line_manager', 'hod', 'self'].includes(r.target_type) ? null : r.target_id ?? null,
      })),
    } as PostApiV1HrmsLeavePoliciesBodyNotificationsItem
  })

  const header: TLeavePolicyHeader = {
    title,
    description,
    employee_category: input.employee_category ?? 'both',
    approval_workflow_id: input.approval_workflow_id ?? null,
    is_visible_to_all: flag(input.is_visible_to_all),
    require_proof: flag(input.require_proof),
    is_splittable: isSplittable,
    is_accrued: isAccrued,
    is_prorated: isProrated,
    apply_all_paygrades: applyAllPaygrades,
    is_active: flag(input.is_active, 1),
  }

  const detail: TLeavePolicyDetail = {
    payment_method_enabled: paymentEnabled,
    payment_integration: paymentEnabled ? input.payment_integration ?? null : null,
    pay_type: paymentEnabled ? input.pay_type?.trim() || null : null,
    dependent_policy_id: input.dependent_policy_id ?? null,
    has_los_eligibility: hasLos,
    los_operator: hasLos ? input.los_operator ?? null : null,
    los_months: hasLos ? input.los_months ?? null : null,
    allow_span_two_years: isSplittable ? flag(input.allow_span_two_years) : 0,
    prorate_basis: isProrated ? input.prorate_basis ?? null : null,
    allow_apply_beyond_accrued: isAccrued ? flag(input.allow_apply_beyond_accrued) : 0,
    allow_apply_in_hours: isAccrued ? flag(input.allow_apply_in_hours) : 0,
    // PENDING CONFIRMATION: accrual frequency defaults to monthly
    accrual_frequency: isAccrued ? input.accrual_frequency ?? 'monthly' : null,
    limit_applications: limitApplications,
    limit_period: limitApplications ? input.limit_period ?? null : null,
    limit_count: limitApplications ? input.limit_count ?? null : null,
    eligible_gender: input.eligible_gender ?? 'both',
    restrict_portal_access: flag(input.restrict_portal_access),
    allow_backdate: flag(input.allow_backdate),
    require_reason: flag(input.require_reason),
    disable_relief_officer: disableRelief,
    relief_officer_scope: input.relief_officer_scope ?? 'organization',
    relief_officer_approval: disableRelief ? 'none' : input.relief_officer_approval ?? 'none',
    weekends_count: flag(input.weekends_count),
    public_holidays_count: flag(input.public_holidays_count),
    supervisor_can_add_days: flag(input.supervisor_can_add_days),
    has_allowance: flag(input.has_allowance),
    default_duration_days: input.default_duration_days ?? null,
  }

  return {
    header,
    detail,
    leaveTypeId: input.leave_type_id ?? null,
    paygrades: paygrades.map((p) => ({
      paygrade_id: p.paygrade_id,
      duration_days: p.duration_days ?? null,
      notice_period_days: p.notice_period_days ?? null,
      rollover_days: p.rollover_days ?? null,
      rollover_expiry_date: p.rollover_expiry_date || null,
      handover_note_required: flag(p.handover_note_required),
    })) as PostApiV1HrmsLeavePoliciesBodyPaygradesItem[],
    notifications,
  }
}

const ensurePolicy = async (id: number, repo: Pick<TPolicyRepo, 'getSingle'>, transaction: Transaction) => {
  const policy = await repo.getSingle(id, transaction)
  if (!policy) throw notFoundError('Leave policy', id)
  return policy
}

const validateReferences = async (
  data: TNormalizedLeavePolicy,
  repo: TPolicyRepo,
  transaction: Transaction,
  policyId?: number,
) => {
  if (await repo.findByTitle(data.header.title!, transaction, policyId)) {
    throw conflictError('Leave policy with this name already exists')
  }
  if (data.header.approval_workflow_id && !(await repo.getActiveWorkflow(data.header.approval_workflow_id, transaction))) {
    throw badRequestError('Approval workflow is not active')
  }
  const dependentId = data.detail.dependent_policy_id
  if (dependentId) {
    if (dependentId === policyId) throw badRequestError('A policy cannot depend on itself')
    if (!(await repo.getSingle(dependentId, transaction))) throw badRequestError('Dependent leave policy not found')
  }
  const paygradeIds = data.paygrades.map((p) => p.paygrade_id)
  const existing = new Set(await repo.findExistingPaygradeIds(paygradeIds, transaction))
  const missing = paygradeIds.filter((id) => !existing.has(id))
  if (missing.length) throw badRequestError(`Invalid paygrade id(s): ${missing.join(', ')}`)
}

/** A policy maps 1:1 to a leave type so old requests keep working; the type is created from the title when not given */
const resolveLeaveType = async (
  data: TNormalizedLeavePolicy,
  repo: TPolicyRepo,
  transaction: Transaction,
  policyId?: number,
  currentLeaveTypeId?: number,
) => {
  const leaveTypeId = data.leaveTypeId ?? currentLeaveTypeId
  if (leaveTypeId) {
    const leaveType = await repo.getLeaveType(leaveTypeId, transaction)
    if (!leaveType) throw badRequestError('Leave type not found')
    if (await repo.findPolicyByLeaveType(leaveTypeId, transaction, policyId)) {
      throw conflictError('Leave type is already used by another leave policy')
    }
    return leaveTypeId
  }
  const sameName = await repo.findLeaveTypeByName(data.header.title!, transaction)
  if (sameName && !(await repo.findPolicyByLeaveType(sameName.id, transaction, policyId))) return sameName.id
  return (await repo.createLeaveType(data.header.title!, transaction)).id
}

const savePolicySteps = async (
  policyId: number,
  data: TNormalizedLeavePolicy,
  leaveTypeId: number,
  userId: number | undefined,
  repo: TPolicyRepo,
  transaction: Transaction,
) => {
  const moduleId = await repo.findModuleIdByCode(LEAVE_MODULE_CODES.request, transaction)
  if (!moduleId && data.notifications.length) throw badRequestError(`Module ${LEAVE_MODULE_CODES.request} is not configured`)
  await repo.saveDetail(policyId, { ...data.detail, leave_type_id: leaveTypeId }, userId, transaction)
  await repo.savePaygrades(policyId, data.header.apply_all_paygrades ? [] : data.paygrades, userId, transaction)
  await repo.saveNotifications(policyId, moduleId ?? 0, data.notifications, userId, transaction)
}

export const leavePolicyCreateUseCase = async (input: PostApiV1HrmsLeavePoliciesBody, repo: TPolicyRepo, transaction: Transaction) => {
  const data = normalizeLeavePolicy(input)
  await validateReferences(data, repo, transaction)
  const leaveTypeId = await resolveLeaveType(data, repo, transaction)
  const policy = await repo.create(
    { ...data.header, code: await repo.nextCode(transaction), created_by: input.created_by },
    transaction,
  )
  await savePolicySteps(policy.id, data, leaveTypeId, input.created_by, repo, transaction)
  return { success: true, id: policy.id, code: policy.code }
}

export const leavePolicyEditUseCase = async (
  id: number,
  input: PutApiV1HrmsLeavePoliciesIdBody,
  repo: TPolicyRepo,
  transaction: Transaction,
) => {
  const current = await ensurePolicy(id, repo, transaction)
  const data = normalizeLeavePolicy(input)
  const saved = current.leave_detail
  // once saved, only options of the same payment category can change
  if (saved?.payment_integration && data.detail.payment_integration && saved.payment_integration !== data.detail.payment_integration) {
    throw badRequestError('Leave payment method cannot be changed once saved, only options of the same category')
  }
  await validateReferences(data, repo, transaction, id)
  const leaveTypeId = await resolveLeaveType(data, repo, transaction, id, saved?.leave_type_id)
  await repo.update(id, { ...data.header, updated_by: input.updated_by }, transaction)
  await savePolicySteps(id, data, leaveTypeId, input.updated_by, repo, transaction)
  // keep the leave type name of old requests in line with the policy name
  if (saved?.leave_type && saved.leave_type.name === current.title && current.title !== data.header.title) {
    await repo.updateLeaveType(leaveTypeId, { name: data.header.title! }, transaction)
  }
  return { success: true }
}

export const leavePolicyStatusUseCase = async (
  id: number,
  input: PutApiV1HrmsLeavePoliciesIdStatusBody,
  repo: Pick<TPolicyRepo, 'getSingle' | 'update'>,
  transaction: Transaction,
) => {
  await ensurePolicy(id, repo, transaction)
  await repo.update(id, { is_active: input.is_active ? 1 : 0, updated_by: input.updated_by }, transaction)
  return { success: true }
}

/** Deletes an unused policy; a policy already used anywhere is deactivated instead */
export const leavePolicyDeleteUseCase = async (
  id: number,
  userId: number | undefined,
  repo: Pick<TPolicyRepo, 'getSingle' | 'update' | 'countUsages' | 'delete' | 'updateLeaveType'>,
  transaction: Transaction,
) => {
  const policy = await ensurePolicy(id, repo, transaction)
  const usage = await repo.countUsages(id, transaction)
  if (Object.values(usage).some((count) => count > 0)) {
    await repo.update(id, { is_active: 0, updated_by: userId }, transaction)
    return { success: true, deactivated: true, usage }
  }
  await repo.delete(id, transaction)
  if (policy.leave_detail?.leave_type_id) {
    await repo.updateLeaveType(policy.leave_detail.leave_type_id, { is_active: 0 }, transaction)
  }
  return { success: true, deactivated: false }
}

export const leavePolicyListUseCase = async (
  query: TPaged<GetApiV1HrmsLeavePoliciesParams>,
  repo: Pick<TPolicyRepo, 'list'>,
  transaction: Transaction,
) => {
  const parsedSearch: SearchParams = query.searchQuery ? JSON.parse(query.searchQuery) : {}
  const multipleSort: TSort = query.sortDirection ? JSON.parse(query.sortDirection) : []
  const whereClause: TWhereClause = { [Op.and]: [{ policy_type: 'leave' }] }
  if (query.is_active !== undefined) whereClause[Op.and].push({ is_active: query.is_active })
  if (query.search) whereClause[Op.and].push({ title: { [Op.like]: `%${query.search}%` } })

  const attributes = Object.keys(HrPolicy.getAttributes()).filter((column) => !removedColumnsFromList.includes(column))
  const include: TModuleIncludedWithNested<TModelsArray> = [
    {
      model: HrLeavePolicyDetail,
      as: 'leave_detail',
      attributes: ['id', 'leave_type_id', 'has_allowance', 'accrual_frequency', 'eligible_gender'],
    },
    { model: ApprovalWorkflow, as: 'approval_workflow', attributes: ['id', 'name'] },
  ]
  const result = await searchSortAndPaginate(
    parsedSearch,
    query.page,
    query.pageSize,
    multipleSort.length ? multipleSort : [['title', 'ASC']],
    attributes,
    repo,
    transaction,
    include,
    '',
    '',
    '',
    whereClause,
  )
  // list columns: Accrual, Splittable, Visible to employees, Has an allowance (Yes / No)
  const yesNo = (value: number | undefined | null) => (value ? 'Yes' : 'No')
  return {
    ...result,
    rows: result.rows.map((policy: HrPolicy) => ({
      ...policy.toJSON(),
      accrual: yesNo(policy.is_accrued),
      splittable: yesNo(policy.is_splittable),
      visible_to_employees: yesNo(policy.is_visible_to_all),
      has_an_allowance: yesNo(policy.leave_detail?.has_allowance),
    })),
  }
}

export const leavePolicyActiveListUseCase = async (repo: Pick<TPolicyRepo, 'listActive'>, transaction: Transaction) =>
  repo.listActive(transaction)

export const getSingleLeavePolicyUseCase = async (id: number, repo: Pick<TPolicyRepo, 'getSingle'>, transaction: Transaction) => {
  const policy = await ensurePolicy(id, repo, transaction)
  const json = policy.toJSON()
  const steps = [...(json.approval_workflow?.approval_workflow_steps ?? [])].sort(
    (a: { step_order: number }, b: { step_order: number }) => a.step_order - b.step_order,
  )
  return {
    ...json,
    approval_workflow: json.approval_workflow ? { ...json.approval_workflow, approval_workflow_steps: steps } : null,
  }
}

/** Paygrades step: searchable, paginated paygrade list with the pay group */
export const leavePaygradeListUseCase = async (
  query: TPaged<GetApiV1HrmsLeavePaygradesParams>,
  repo: Pick<TPolicyRepo, 'listPaygrades'>,
  transaction: Transaction,
) => {
  const parsedSearch: SearchParams = query.searchQuery ? JSON.parse(query.searchQuery) : {}
  const multipleSort: TSort = query.sortDirection ? JSON.parse(query.sortDirection) : []
  const whereClause: TWhereClause = { [Op.and]: [{ is_active: 1 }] }
  if (query.search) {
    whereClause[Op.and].push({
      [Op.or]: [
        { name: { [Op.like]: `%${query.search}%` } },
        { code: { [Op.like]: `%${query.search}%` } },
        { '$designation.name$': { [Op.like]: `%${query.search}%` } },
      ],
    })
  }
  const attributes = Object.keys(MPaygrade.getAttributes()).filter((column) => !removedColumnsFromList.includes(column))
  return searchSortAndPaginate(
    parsedSearch,
    query.page,
    query.pageSize,
    multipleSort.length ? multipleSort : [['name', 'ASC']],
    attributes,
    { list: repo.listPaygrades },
    transaction,
    [{ model: Designation, as: 'designation', attributes: ['id', 'name'] }],
    '',
    '',
    '',
    whereClause,
  )
}

/* ------------------------------------------ Bulk upload ----------------------------------------- */

type TPolicyColumnKey =
  | 'title'
  | 'description'
  | 'employee_category'
  | 'eligible_gender'
  | 'approval_workflow'
  | 'is_splittable'
  | 'is_accrued'
  | 'is_prorated'
  | 'prorate_basis'
  | 'is_visible_to_all'
  | 'require_reason'
  | 'require_proof'
  | 'allow_backdate'
  | 'weekends_count'
  | 'public_holidays_count'
  | 'disable_relief_officer'
  | 'paygrades'
  | 'duration_days'
  | 'notice_period_days'
  | 'rollover_days'

export const LEAVE_POLICY_TEMPLATE_FILE_NAME = 'bulk-upload-leave-policy-template.csv'

export const LEAVE_POLICY_BULK_COLUMNS: TBulkUploadColumn<TPolicyColumnKey>[] = [
  { key: 'title', header: 'Name', required: true },
  { key: 'description', header: 'Description', required: true },
  { key: 'employee_category', header: 'Employee Category (Confirmed/Unconfirmed/Both)' },
  { key: 'eligible_gender', header: 'Eligible Gender (Both/Male/Female)' },
  { key: 'approval_workflow', header: 'Approval Workflow' },
  { key: 'is_splittable', header: 'Splittable (Yes/No)' },
  { key: 'is_accrued', header: 'Accrued (Yes/No)' },
  { key: 'is_prorated', header: 'Prorated (Yes/No)' },
  { key: 'prorate_basis', header: 'Prorate By (Employment Date/Contract Start Date/Confirmation Date)' },
  { key: 'is_visible_to_all', header: 'Visible To All Employees (Yes/No)' },
  { key: 'require_reason', header: 'Require Reason (Yes/No)' },
  { key: 'require_proof', header: 'Require Proof (Yes/No)' },
  { key: 'allow_backdate', header: 'Allow Backdating (Yes/No)' },
  { key: 'weekends_count', header: 'Weekends Count As Leave Days (Yes/No)' },
  { key: 'public_holidays_count', header: 'Public Holidays Count As Leave Days (Yes/No)' },
  { key: 'disable_relief_officer', header: 'Disable Relief Officer (Yes/No)' },
  { key: 'paygrades', header: 'Paygrade Codes (separated by ; or ALL)', required: true },
  { key: 'duration_days', header: 'Duration Days', required: true },
  { key: 'notice_period_days', header: 'Notice Period Days' },
  { key: 'rollover_days', header: 'Rollover Days' },
]

const policyHeader = (key: TPolicyColumnKey) => LEAVE_POLICY_BULK_COLUMNS.find((c) => c.key === key)!.header

export const leavePolicyBulkTemplateUseCase = () => ({
  fileName: LEAVE_POLICY_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(LEAVE_POLICY_BULK_COLUMNS),
})

const yesNoCell = (value: TBulkUploadRow<TPolicyColumnKey>['values'][TPolicyColumnKey], key: TPolicyColumnKey) => {
  const text = bulkCell.enum(value, policyHeader(key), ['Yes', 'No'] as const)
  return text === 'Yes' ? 1 : 0
}

/** Creates leave policies from a CSV (Information step + paygrade durations). dry_run only validates (Validate step). */
export const leavePolicyBulkUploadUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; userId?: number },
  repo: TPolicyRepo,
  transaction: Transaction,
) => {
  const rows = await parseBulkUploadFile(file, LEAVE_POLICY_BULK_COLUMNS)

  const titles = rows.map((r) => bulkCell.text(r.values.title, policyHeader('title'))).filter((t): t is string => Boolean(t))
  const existingTitles = new Set((await repo.findByTitles(titles, transaction)).map((p) => p.title.toLowerCase()))
  const titleCount = new Map<string, number>()
  titles.forEach((t) => titleCount.set(t.toLowerCase(), (titleCount.get(t.toLowerCase()) ?? 0) + 1))

  const workflowNames = rows.map((r) => bulkCell.text(r.values.approval_workflow, policyHeader('approval_workflow'))).filter((n): n is string => Boolean(n))
  const workflows = new Map((await repo.findWorkflowsByNames(workflowNames, transaction)).map((w) => [w.name.toLowerCase(), w.id]))

  const paygradeCodes = rows.flatMap((r) =>
    (bulkCell.text(r.values.paygrades, policyHeader('paygrades')) ?? '')
      .split(';')
      .map((c) => c.trim())
      .filter((c) => c && c.toUpperCase() !== 'ALL'),
  )
  const paygrades = new Map((await repo.findPaygradesByCodes(paygradeCodes, transaction)).map((p) => [p.code.toLowerCase(), p.id]))

  const mapRow = (row: TBulkUploadRow<TPolicyColumnKey>) => {
    const { values } = row
    const title = bulkCell.text(values.title, policyHeader('title'), true)!
    if ((titleCount.get(title.toLowerCase()) ?? 0) > 1) throw new BulkUploadRowError('Name is repeated in the file', policyHeader('title'), title)
    if (existingTitles.has(title.toLowerCase())) throw new BulkUploadRowError('Leave policy with this name already exists', policyHeader('title'), title)

    const workflowName = bulkCell.text(values.approval_workflow, policyHeader('approval_workflow'))
    const workflowId = workflowName ? workflows.get(workflowName.toLowerCase()) : null
    if (workflowName && !workflowId) throw new BulkUploadRowError('Active approval workflow not found', policyHeader('approval_workflow'), workflowName)

    const paygradeText = bulkCell.text(values.paygrades, policyHeader('paygrades'), true)!
    const applyAll = paygradeText.trim().toUpperCase() === 'ALL'
    const codes = applyAll ? [] : paygradeText.split(';').map((c) => c.trim()).filter(Boolean)
    const missing = codes.filter((c) => !paygrades.has(c.toLowerCase()))
    if (missing.length) throw new BulkUploadRowError(`Paygrade code(s) not found: ${missing.join(', ')}`, policyHeader('paygrades'), paygradeText)

    const durationDays = bulkCell.number(values.duration_days, policyHeader('duration_days'), true)!
    if (durationDays < 0) throw new BulkUploadRowError('Duration Days must not be negative', policyHeader('duration_days'), values.duration_days)
    const noticeDays = bulkCell.number(values.notice_period_days, policyHeader('notice_period_days'))
    const rolloverDays = bulkCell.number(values.rollover_days, policyHeader('rollover_days'))

    const category = bulkCell.enum(values.employee_category, policyHeader('employee_category'), ['Confirmed', 'Unconfirmed', 'Both'] as const)
    const gender = bulkCell.enum(values.eligible_gender, policyHeader('eligible_gender'), ['Both', 'Male', 'Female'] as const)
    const prorateBasis = bulkCell.enum(values.prorate_basis, policyHeader('prorate_basis'), [
      'Employment Date',
      'Contract Start Date',
      'Confirmation Date',
    ] as const)

    const body: PostApiV1HrmsLeavePoliciesBody = {
      title,
      description: bulkCell.text(values.description, policyHeader('description'), true)!,
      employee_category: (category?.toLowerCase() ?? 'both') as PostApiV1HrmsLeavePoliciesBody['employee_category'],
      eligible_gender: (gender?.toLowerCase() ?? 'both') as PostApiV1HrmsLeavePoliciesBody['eligible_gender'],
      approval_workflow_id: workflowId ?? null,
      is_splittable: yesNoCell(values.is_splittable, 'is_splittable') as PostApiV1HrmsLeavePoliciesBody['is_splittable'],
      is_accrued: yesNoCell(values.is_accrued, 'is_accrued') as PostApiV1HrmsLeavePoliciesBody['is_accrued'],
      is_prorated: yesNoCell(values.is_prorated, 'is_prorated') as PostApiV1HrmsLeavePoliciesBody['is_prorated'],
      prorate_basis: (prorateBasis?.toLowerCase().replace(/ /g, '_') ?? null) as PostApiV1HrmsLeavePoliciesBody['prorate_basis'],
      is_visible_to_all: yesNoCell(values.is_visible_to_all, 'is_visible_to_all') as PostApiV1HrmsLeavePoliciesBody['is_visible_to_all'],
      require_reason: yesNoCell(values.require_reason, 'require_reason') as PostApiV1HrmsLeavePoliciesBody['require_reason'],
      require_proof: yesNoCell(values.require_proof, 'require_proof') as PostApiV1HrmsLeavePoliciesBody['require_proof'],
      allow_backdate: yesNoCell(values.allow_backdate, 'allow_backdate') as PostApiV1HrmsLeavePoliciesBody['allow_backdate'],
      weekends_count: yesNoCell(values.weekends_count, 'weekends_count') as PostApiV1HrmsLeavePoliciesBody['weekends_count'],
      public_holidays_count: yesNoCell(values.public_holidays_count, 'public_holidays_count') as PostApiV1HrmsLeavePoliciesBody['public_holidays_count'],
      disable_relief_officer: yesNoCell(values.disable_relief_officer, 'disable_relief_officer') as PostApiV1HrmsLeavePoliciesBody['disable_relief_officer'],
      apply_all_paygrades: (applyAll ? 1 : 0) as PostApiV1HrmsLeavePoliciesBody['apply_all_paygrades'],
      default_duration_days: applyAll ? durationDays : null,
      paygrades: codes.map((code) => ({
        paygrade_id: paygrades.get(code.toLowerCase())!,
        duration_days: durationDays,
        notice_period_days: noticeDays,
        rollover_days: rolloverDays,
      })),
      created_by: options.userId,
    }
    try {
      normalizeLeavePolicy(body)
    } catch (error) {
      throw new BulkUploadRowError((error as Error).message)
    }
    return body
  }

  return processBulkUpload({
    rows,
    mapRow,
    persistRow: async ({ data }) => {
      await leavePolicyCreateUseCase(data, repo, transaction)
    },
    dryRun: options.dryRun,
  })
}
