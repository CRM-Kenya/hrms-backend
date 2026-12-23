import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { chooseOrganization, assertOrganizationInScope } from '@/infrastructure/orm/sqlize/orgScope'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { mySqlConfirmationDataRepository as confirmationData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlConfirmationDataRepository'
import type { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import type { EmployeeConfirmationRequest } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmationRequest'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { MySqlHrNotificationRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrNotificationRepository'
import { approveStep, declineStep, describeApprovalStatus, startApproval } from '../approvalEngine'
import { sendHrNotification } from '../hrNotificationUseCase'
import { TBulkUploadColumn, TBulkUploadFile } from '@/application/services/bulkUpload/bulkUploadTypes'
import { BulkUploadRowError, buildBulkUploadTemplateCsv, bulkCell, parseBulkUploadFile, processBulkUpload } from '@/application/services/bulkUpload/bulkUploadService'
import { badRequestError, conflictError, notFoundError } from '../employeeCommon'
import { findLetterTemplate, generateConfirmationLetter, letterSendUseCase } from './letterUseCase'
import {
  departmentInclude,
  designationInclude,
  EMPLOYEE_REF_ATTRIBUTES,
  employeeOrganizationCondition,
  employeeRef,
  letterDate,
  pageOf,
  TPaging,
  today,
} from './onboardingCommon'

const approvalRepo = MySqlApprovalRequestRepository
const MODULE_CODE = 'hrms.onboarding.confirmation'
const REQUEST_ENTITY = 'employee_confirmation_request'
const REMINDER_KEY = 'confirmation.reminder_days'
/** a removed policy (is_active 0 is a switched off one) */
const REMOVED = 2

/* ------------------------------ confirmation policies ------------------------------ */

export type TConfirmationPolicyInput = {
  organization_id?: number | null
  title: string
  description?: string | null
  designation_ids: number[]
  attach_verification: number
  attach_confirmation_letter: number
  letter_template_id?: number | null
  duration_months: number
  appraise_employee: number
  reminder_enabled: number
  reminder_days: number[]
  approval_workflow_id?: number | null
  is_active?: number
}

const policyIncludes = () => [
  { model: confirmationData.hrConfirmationPolicyDetail, as: 'hr_confirmation_policy_details' },
  { model: confirmationData.hrPolicyDesignation, as: 'hr_policy_designations', attributes: ['id', 'designation_id'] },
  { model: confirmationData.hrPolicyMetadata, as: 'hr_policy_metadata', attributes: ['id', 'meta_key', 'meta_value'] },
  { model: confirmationData.approvalWorkflow, as: 'approval_workflow', attributes: ['id', 'name'] },
]

const policyOut = (p: HrPolicy, designations: Map<number, string>) => {
  const detail = p.hr_confirmation_policy_details?.[0]
  const designationIds = (p.hr_policy_designations ?? []).map((d) => d.designation_id)
  const reminder = p.hr_policy_metadata?.find((m) => m.meta_key === REMINDER_KEY)?.meta_value
  return {
    id: p.id,
    organization_id: p.organization_id ?? null,
    title: p.title,
    description: p.description,
    designation_ids: designationIds,
    designations: designationIds.map((id) => ({ id, name: designations.get(id) ?? '' })),
    attach_verification: detail?.attach_verification ?? 0,
    attach_confirmation_letter: detail?.attach_confirmation_letter ?? 0,
    letter_template_id: detail?.letter_template_id ?? null,
    duration_months: detail?.duration_months ?? 0,
    appraise_employee: detail?.appraise_employee ?? 0,
    reminder_enabled: detail?.reminder_enabled ?? 0,
    reminder_days: reminder ? reminder.split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0) : [],
    approval_workflow_id: p.approval_workflow_id,
    approval_workflow: p.approval_workflow ? { id: p.approval_workflow.id, name: p.approval_workflow.name } : null,
    is_active: p.is_active,
  }
}

const designationNames = async (policies: HrPolicy[], transaction: Transaction) => {
  const ids = [...new Set(policies.flatMap((p) => (p.hr_policy_designations ?? []).map((d) => d.designation_id)))]
  if (!ids.length) return new Map<number, string>()
  const rows = await confirmationData.designation.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id', 'name'], transaction })
  return new Map(rows.map((r) => [r.id, r.name]))
}

export const confirmationPolicyListUseCase = async (query: TPaging, transaction: Transaction) => {
  const { rows, count } = await confirmationData.hrPolicy.findAndCountAll({
    where: { policy_type: 'confirmation', is_active: { [Op.in]: [0, 1] }, ...(query.search ? { title: { [Op.like]: `%${query.search}%` } } : {}) },
    include: policyIncludes(),
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  const names = await designationNames(rows, transaction)
  return { count, rows: rows.map((p) => policyOut(p, names)) }
}

export const confirmationPolicyActiveUseCase = async (transaction: Transaction) =>
  (await confirmationData.hrPolicy.findAll({ where: { policy_type: 'confirmation', is_active: 1 }, attributes: ['id', 'title'], order: [['title', 'ASC']], transaction })).map((p) => ({ id: p.id, title: p.title }))

const findPolicy = async (id: number, transaction: Transaction) => {
  const policy = await confirmationData.hrPolicy.findOne({ where: { id, policy_type: 'confirmation', is_active: { [Op.in]: [0, 1] } }, include: policyIncludes(), transaction })
  if (!policy) throw notFoundError('Confirmation policy', id)
  return policy
}

export const confirmationPolicyGetUseCase = async (id: number, transaction: Transaction) => {
  const policy = await findPolicy(id, transaction)
  return policyOut(policy, await designationNames([policy], transaction))
}

export const confirmationPolicySaveUseCase = async (id: number | null, input: TConfirmationPolicyInput, actorId: number, transaction: Transaction) => {
  const title = input.title.trim()
  const same = await confirmationData.hrPolicy.findOne({
    where: { policy_type: 'confirmation', title, is_active: { [Op.in]: [0, 1] }, ...(id ? { id: { [Op.ne]: id } } : {}) },
    attributes: ['id'],
    transaction,
  })
  if (same) throw conflictError('A confirmation policy with this title already exists')
  if (input.approval_workflow_id) {
    const workflow = await confirmationData.approvalWorkflow.findOne({ where: { id: input.approval_workflow_id, is_active: 1 }, attributes: ['id'], transaction })
    if (!workflow) throw badRequestError('The approval workflow is not active')
  }
  if (input.attach_confirmation_letter) {
    if (!input.letter_template_id) throw badRequestError('Choose the confirmation letter template')
    await findLetterTemplate(input.letter_template_id, 'confirmation_letter', transaction)
  }
  const designationIds = [...new Set((input.designation_ids ?? []).map(Number))]
  const header = {
    title,
    description: input.description?.trim() || null,
    approval_workflow_id: input.approval_workflow_id ?? null,
    employee_category: 'unconfirmed',
    apply_all_paygrades: designationIds.length ? 0 : 1,
    is_active: input.is_active ?? 1,
  }
  let policyId: number
  if (id) {
    const policy = await findPolicy(id, transaction)
    await policy.update({ ...header, updated_by: actorId }, { transaction })
    policyId = policy.id
  } else {
    const created = await confirmationData.hrPolicy.create({ ...header, organization_id: chooseOrganization(input.organization_id), policy_type: 'confirmation', created_by: actorId } as never, { transaction })
    await created.update({ code: `CNF${String(created.id).padStart(4, '0')}` }, { transaction })
    policyId = created.id
  }
  const detail = {
    attach_verification: input.attach_verification ? 1 : 0,
    attach_confirmation_letter: input.attach_confirmation_letter ? 1 : 0,
    letter_template_id: input.attach_confirmation_letter ? input.letter_template_id ?? null : null,
    duration_months: input.duration_months,
    appraise_employee: input.appraise_employee ? 1 : 0,
    reminder_enabled: input.reminder_enabled ? 1 : 0,
  }
  const existing = await confirmationData.hrConfirmationPolicyDetail.findOne({ where: { policy_id: policyId }, transaction })
  if (existing) await existing.update({ ...detail, updated_by: actorId }, { transaction })
  else await confirmationData.hrConfirmationPolicyDetail.create({ ...detail, policy_id: policyId, created_by: actorId } as never, { transaction })

  await confirmationData.hrPolicyDesignation.destroy({ where: { policy_id: policyId }, transaction })
  if (designationIds.length) {
    await confirmationData.hrPolicyDesignation.bulkCreate(designationIds.map((designationId) => ({ policy_id: policyId, designation_id: designationId, created_by: actorId })) as never[], { transaction })
  }
  await confirmationData.hrPolicyMetadata.destroy({ where: { policy_id: policyId, meta_key: REMINDER_KEY }, transaction })
  const days = [...new Set((input.reminder_days ?? []).map(Number))].filter((n) => n > 0).sort((a, b) => b - a)
  if (input.reminder_enabled && days.length) {
    await confirmationData.hrPolicyMetadata.create({ policy_id: policyId, meta_key: REMINDER_KEY, meta_value: days.join(','), created_by: actorId } as never, { transaction })
  }
  return confirmationPolicyGetUseCase(policyId, transaction)
}

export const confirmationPolicyDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const policy = await findPolicy(id, transaction)
  const used = await confirmationData.onboardingBatch.count({ where: { confirmation_policy_id: id, is_active: 1 }, transaction })
  if (used) throw conflictError('Onboarding batches use this policy: change them first')
  const open = await confirmationData.employeeConfirmation.count({ where: { policy_id: id, status: { [Op.in]: ['on_probation', 'pending_confirmation', 'extended'] } }, transaction })
  if (open) throw conflictError('Employees on probation follow this policy: it cannot be removed')
  await policy.update({ is_active: REMOVED, updated_by: actorId }, { transaction })
  return { id }
}

/* --------------------------------- confirmations --------------------------------- */

const OPEN_STATUSES = ['on_probation', 'pending_confirmation', 'extended'] as const

const confirmationOut = (c: EmployeeConfirmation) => ({
  id: c.id,
  employee: employeeRef(c.employee),
  policy: c.policy ? { id: c.policy.id, title: c.policy.title } : null,
  batch: c.batch ? { id: c.batch.id, title: c.batch.title } : null,
  probation_start_date: c.probation_start_date,
  due_date: c.due_date,
  extended_due_date: c.extended_due_date,
  confirmed_date: c.confirmed_date,
  status: c.status,
  letter_id: c.letter_id ?? null,
})

const confirmationIncludes = (search?: string, organizationId?: number) => {
  const like = search ? { [Op.like]: `%${search}%` } : null
  return [
    {
      model: confirmationData.employee,
      as: 'employee',
      attributes: [...EMPLOYEE_REF_ATTRIBUTES, 'emp_doc_sponsor_id'],
      include: [designationInclude, departmentInclude],
      required: true,
      where: {
        ...employeeOrganizationCondition(),
        ...(organizationId ? { emp_doc_sponsor_id: organizationId } : {}),
        ...(like ? { [Op.or]: [{ employee_name: like }, { code: like }] } : {}),
      },
    },
    { model: confirmationData.hrPolicy, as: 'policy', attributes: ['id', 'title'] },
    { model: confirmationData.onboardingBatch, as: 'batch', attributes: ['id', 'title'] },
  ]
}

export const confirmationListUseCase = async (
  query: TPaging & { status?: string; scope?: 'probation' | 'all'; organization_id?: number },
  transaction: Transaction,
) => {
  if (query.organization_id) assertOrganizationInScope(query.organization_id)
  const status = query.status ? { status: query.status } : query.scope === 'all' ? {} : { status: { [Op.in]: [...OPEN_STATUSES] } }
  const { rows, count } = await confirmationData.employeeConfirmation.findAndCountAll({
    where: status,
    include: confirmationIncludes(query.search, query.organization_id),
    order: [['due_date', 'ASC'], ['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  return { count, rows: rows.map(confirmationOut) }
}

const findConfirmation = async (id: number, transaction: Transaction) => {
  const confirmation = await confirmationData.employeeConfirmation.findOne({ where: { id }, include: confirmationIncludes(), transaction })
  if (!confirmation) throw notFoundError('Confirmation', id)
  return confirmation
}

/* ------------------------------ confirmation requests ------------------------------ */

export type TConfirmationRequestInput = {
  confirmation_id: number
  request_type: 'confirmation' | 'extension'
  extension_months?: number | null
  proposed_date?: string | null
  remarks?: string | null
}

const notify = async (eventKey: string, employeeId: number, entityId: number, actorId: number, replacements: Record<string, string | null | undefined>, transaction: Transaction) => {
  const actor = await confirmationData.employee.findByPk(actorId, { attributes: ['employee_name'], transaction })
  await sendHrNotification(
    { eventKey, recipientIds: [employeeId], entityId, modulePath: '/hrms/confirmation/ongoing-probation', createdBy: actorId, replacements: { ...replacements, '#UserName': actor?.employee_name } },
    MySqlHrNotificationRepository,
    transaction,
  )
}

/** An approved request confirms the employee (with the policy's confirmation letter) or extends the probation */
const effect = async (request: EmployeeConfirmationRequest, actorId: number, transaction: Transaction) => {
  const confirmation = await findConfirmation(request.confirmation_id, transaction)
  if (request.request_type === 'confirmation') {
    const date = request.proposed_date || today()
    await confirmation.update({ status: 'confirmed', confirmed_date: date, updated_by: actorId }, { transaction })
    await confirmationData.employee.update({ employment_status: 'confirmed', confirmation_date: date, updated_by: actorId } as never, { where: { id: confirmation.employee_id }, transaction })
    const detail = confirmation.policy_id ? await confirmationData.hrConfirmationPolicyDetail.findOne({ where: { policy_id: confirmation.policy_id }, transaction }) : null
    if (detail?.attach_confirmation_letter && detail.letter_template_id) {
      await generateConfirmationLetter(confirmation.employee_id, detail.letter_template_id, confirmation, actorId, transaction)
    }
    await notify('confirmation.confirmed', confirmation.employee_id, confirmation.id, actorId, { '#Date': letterDate(date) }, transaction)
  } else {
    const from = confirmation.extended_due_date || confirmation.due_date
    const until = request.proposed_date || dayjs(from).add(request.extension_months ?? 0, 'month').format('YYYY-MM-DD')
    await confirmation.update({ status: 'extended', extended_due_date: until, updated_by: actorId }, { transaction })
    await notify('confirmation.extended', confirmation.employee_id, confirmation.id, actorId, { '#Date': letterDate(until) }, transaction)
  }
  await request.update({ status: 'approved', updated_by: actorId }, { transaction })
}

const decline = async (request: EmployeeConfirmationRequest, actorId: number, transaction: Transaction) => {
  const confirmation = await findConfirmation(request.confirmation_id, transaction)
  await request.update({ status: 'declined', updated_by: actorId }, { transaction })
  await confirmation.update({ status: confirmation.extended_due_date ? 'extended' : 'on_probation', updated_by: actorId }, { transaction })
  await notify('confirmation.request.declined', confirmation.employee_id, confirmation.id, actorId, { '#RequestType': request.request_type }, transaction)
}

export const confirmationRequestCreateUseCase = async (input: TConfirmationRequestInput, actorId: number, transaction: Transaction) => {
  const confirmation = await findConfirmation(input.confirmation_id, transaction)
  if (!(OPEN_STATUSES as readonly string[]).includes(confirmation.status)) throw badRequestError('This employee is not on probation')
  if (input.request_type === 'extension' && !input.extension_months && !input.proposed_date) throw badRequestError('Enter the extension in months')
  const open = await confirmationData.employeeConfirmationRequest.findOne({ where: { confirmation_id: confirmation.id, status: 'pending' }, attributes: ['id'], transaction })
  if (open) throw conflictError('A request for this probation is already waiting for a decision')
  const request = await confirmationData.employeeConfirmationRequest.create(
    {
      confirmation_id: confirmation.id,
      request_type: input.request_type,
      requested_by: actorId,
      extension_months: input.request_type === 'extension' ? input.extension_months ?? null : null,
      proposed_date: input.proposed_date || null,
      remarks: input.remarks?.trim() || null,
      status: 'pending',
      created_by: actorId,
    } as never,
    { transaction },
  )
  await confirmation.update({ status: 'pending_confirmation', updated_by: actorId }, { transaction })
  const policy = confirmation.policy_id ? await confirmationData.hrPolicy.findByPk(confirmation.policy_id, { attributes: ['id', 'approval_workflow_id'], transaction }) : null
  if (policy?.approval_workflow_id) {
    const outcome = await startApproval(
      { moduleCode: MODULE_CODE, entityType: REQUEST_ENTITY, entityId: request.id, workflowId: policy.approval_workflow_id, policyId: policy.id, requesterId: confirmation.employee_id, initiatedBy: actorId },
      approvalRepo,
      transaction,
    )
    if (outcome.status === 'approved') await effect(request, actorId, transaction)
  }
  return { id: request.id, status: (await confirmationData.employeeConfirmationRequest.findByPk(request.id, { transaction }))!.status }
}

export const confirmationRequestListUseCase = async (
  query: TPaging & { request_type: 'confirmation' | 'extension'; status?: string },
  actorId: number,
  transaction: Transaction,
) => {
  const { rows, count } = await confirmationData.employeeConfirmationRequest.findAndCountAll({
    where: { request_type: query.request_type, ...(query.status ? { status: query.status } : {}) },
    include: [{ model: confirmationData.employeeConfirmation, as: 'confirmation', required: true, include: confirmationIncludes(query.search) }],
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  const requesters = await confirmationData.employee.findAll({ where: { id: { [Op.in]: [...new Set(rows.map((r) => r.requested_by))] } }, attributes: ['id', 'employee_name'], transaction })
  const requesterOf = new Map(requesters.map((e) => [e.id, { id: e.id, employee_name: e.employee_name }]))
  const approvals = await approvalRepo.getCurrentForEntities(REQUEST_ENTITY, rows.map((r) => r.id), transaction)
  const approvalOf = new Map(approvals.map((a) => [a.entity_id, a]))
  return {
    count,
    rows: rows.map((r) => {
      const approval = approvalOf.get(r.id)
      const step = approval?.status === 'pending' ? approval.approval_request_steps?.find((s) => s.step_order === approval.current_step_order) : undefined
      const status = describeApprovalStatus(approval)
      return {
        id: r.id,
        request_type: r.request_type,
        status: r.status,
        status_text: status.status_text,
        current_approver: status.current_approver,
        confirmation: confirmationOut(r.confirmation),
        extension_months: r.extension_months,
        proposed_date: r.proposed_date,
        remarks: r.remarks,
        requested_by: requesterOf.get(r.requested_by) ?? null,
        created_at: r.get('created_at'),
        can_decide:
          r.status === 'pending' &&
          (approval?.status === 'pending' ? approval.requester_id !== actorId && (!step?.approver_id || step.approver_id === actorId) : r.confirmation.employee_id !== actorId),
      }
    }),
  }
}

export const confirmationRequestDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const request = await confirmationData.employeeConfirmationRequest.findByPk(id, { transaction })
  if (!request) throw notFoundError('Confirmation request', id)
  const confirmation = await findConfirmation(request.confirmation_id, transaction)
  if (request.status !== 'pending') throw badRequestError('Only a request waiting for a decision can be approved or declined')
  if (confirmation.employee_id === actorId) throw badRequestError('You cannot decide on your own probation')
  const approval = await approvalRepo.getCurrent(REQUEST_ENTITY, id, transaction)
  if (approval?.status === 'pending') {
    const entity = { entityType: REQUEST_ENTITY, entityId: id, actorId, comment: input.comment }
    const outcome = input.decision === 'approve' ? await approveStep(entity, approvalRepo, transaction) : await declineStep(entity, approvalRepo, transaction)
    if (outcome.status === 'approved') await effect(request, actorId, transaction)
    else if (outcome.status === 'declined') await decline(request, actorId, transaction)
  } else if (input.decision === 'approve') await effect(request, actorId, transaction)
  else {
    if (!input.comment?.trim()) throw badRequestError('Give a reason for declining the request')
    await request.update({ remarks: [request.remarks, `Declined: ${input.comment.trim()}`].filter(Boolean).join('\n') }, { transaction })
    await decline(request, actorId, transaction)
  }
  return { id, status: (await confirmationData.employeeConfirmationRequest.findByPk(id, { transaction }))!.status }
}

/* ------------------------------ confirmation bulk upload ------------------------------ */

const CONFIRMATION_COLUMNS = [
  { key: 'code', header: 'Staff ID', required: true, aliases: ['Employee Code', 'Code'] },
  { key: 'probation_start_date', header: 'Probation Start Date (DD/MM/YYYY)', required: true, aliases: ['Probation Start Date', 'Start Date'] },
  { key: 'due_date', header: 'Confirmation Due Date (DD/MM/YYYY)', aliases: ['Confirmation Due Date', 'Due Date'] },
] as const satisfies readonly TBulkUploadColumn[]
type TConfirmationKey = (typeof CONFIRMATION_COLUMNS)[number]['key']
const DATE_FORMATS = ['DD/MM/YYYY', 'D/M/YYYY', 'DD-MM-YYYY', 'D-M-YYYY', 'YYYY-MM-DD']
const header = (key: TConfirmationKey) => CONFIRMATION_COLUMNS.find((c) => c.key === key)!.header
const normCode = (value: string) => value.trim().toLowerCase().replace(/^0+/, '')

export const confirmationBulkTemplateUseCase = () => ({
  fileName: 'confirmation-details-template.csv',
  content: buildBulkUploadTemplateCsv(CONFIRMATION_COLUMNS as unknown as TBulkUploadColumn[]),
})

/** Probation details of employees: a new probation under the policy, or the open one updated */
export const confirmationBulkUploadUseCase = async (file: TBulkUploadFile | undefined, policyId: number, dryRun: boolean, actorId: number, transaction: Transaction) => {
  const policy = await findPolicy(policyId, transaction)
  if (!policy.is_active) throw badRequestError('Choose an active confirmation policy')
  const months = policy.hr_confirmation_policy_details?.[0]?.duration_months ?? 0
  const rows = await parseBulkUploadFile(file, CONFIRMATION_COLUMNS as unknown as TBulkUploadColumn<TConfirmationKey>[])
  const codes = [...new Set(rows.map((r) => bulkCell.text(r.values.code, header('code'))).filter((v): v is string => Boolean(v)))]
  const employees = codes.length
    ? await confirmationData.employee.findAll({ where: { code: { [Op.in]: codes }, is_active: 1, ...employeeOrganizationCondition() }, attributes: ['id', 'code', 'employment_status'], transaction, orgScopeOff: true } as never)
    : []
  const byCode = new Map(employees.map((e) => [normCode(e.code ?? ''), e]))
  const seen = new Map<string, number>()
  return processBulkUpload<TConfirmationKey, { employeeId: number; start: string; due: string }>({
    rows,
    dryRun,
    mapRow: (row) => {
      const code = bulkCell.text(row.values.code, header('code'), true)!
      const previous = seen.get(normCode(code))
      if (previous) throw new BulkUploadRowError(`Staff ID is repeated in the file (row ${previous})`, header('code'), code)
      seen.set(normCode(code), row.rowNumber)
      const employee = byCode.get(normCode(code))
      if (!employee) throw new BulkUploadRowError('Active employee not found for this Staff ID in your organizations', header('code'), code)
      if ((employee.get('employment_status') as string) === 'confirmed') throw new BulkUploadRowError('This employee is already confirmed', header('code'), code)
      const start = bulkCell.date(row.values.probation_start_date, header('probation_start_date'), DATE_FORMATS, true)!
      const due = bulkCell.date(row.values.due_date, header('due_date'), DATE_FORMATS) ?? dayjs(start).add(months, 'month').format('YYYY-MM-DD')
      if (due < start) throw new BulkUploadRowError('The due date must be after the probation start date', header('due_date'), due)
      return { employeeId: employee.id, start, due }
    },
    persistRow: async ({ data }) => {
      const open = await confirmationData.employeeConfirmation.findOne({ where: { employee_id: data.employeeId, status: { [Op.in]: [...OPEN_STATUSES] } }, transaction })
      if (open) await open.update({ policy_id: policyId, probation_start_date: data.start, due_date: data.due, updated_by: actorId }, { transaction })
      else {
        await confirmationData.employeeConfirmation.create(
          { employee_id: data.employeeId, policy_id: policyId, probation_start_date: data.start, due_date: data.due, status: 'on_probation', created_by: actorId } as never,
          { transaction },
        )
      }
    },
  })
}

/** Confirmation letters for confirmed employees of an organization: made from the template, sent unless they need approval */
export const confirmationLettersBulkSendUseCase = async (
  input: { organization_id: number; employee_ids: number[]; letter_template_id: number; delivery_mode: 'email' | 'manual' },
  actorId: number,
  transaction: Transaction,
) => {
  assertOrganizationInScope(input.organization_id)
  await findLetterTemplate(input.letter_template_id, 'confirmation_letter', transaction)
  const ids = [...new Set(input.employee_ids.map(Number))]
  const employees = await confirmationData.employee.findAll({ where: { id: { [Op.in]: ids }, emp_doc_sponsor_id: input.organization_id }, attributes: ['id'], transaction })
  if (employees.length !== ids.length) throw badRequestError('Some of the employees are not in the chosen organization')
  let sent = 0
  let waiting = 0
  for (const id of ids) {
    const confirmation = await confirmationData.employeeConfirmation.findOne({ where: { employee_id: id, status: 'confirmed' }, order: [['id', 'DESC']], transaction })
    const letter = await generateConfirmationLetter(id, input.letter_template_id, confirmation, actorId, transaction)
    if (letter.status === 'approved') {
      await letterSendUseCase(letter.id, input.delivery_mode, actorId, transaction)
      sent += 1
    } else waiting += 1
  }
  return { sent, waiting_approval: waiting }
}
