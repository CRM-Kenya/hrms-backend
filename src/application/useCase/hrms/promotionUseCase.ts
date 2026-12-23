import { Transaction } from 'sequelize'
import dayjs from 'dayjs'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '@/application/services/bulkUpload/bulkUploadService'
import { TBulkUploadColumn, TBulkUploadFile, TBulkUploadRow } from '@/application/services/bulkUpload/bulkUploadTypes'
import { mySqlApprovalRequestRepoPort } from '@/application/port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { approveStep, cancelApproval, declineStep, describeApprovalStatus, getApprovalDetails, startApproval, stepLabel } from '@/application/useCase/hrms/approvalEngine'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { TPromotionCreate, TPromotionRepo } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlPromotionRepository'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { EmployeePromotion } from '@/infrastructure/orm/sqlize/models/EmployeePromotion'
import { issuePromotionLetter } from './promotionLetterUseCase'

export type TPromotionDeps = {
  repo: TPromotionRepo
  approvalRepo: mySqlApprovalRequestRepoPort<Transaction>
  notificationRepo: Pick<mySqlHrNotificationRepoPort<Transaction>, 'findTemplateByEventKey' | 'findSettings' | 'findEmployeeEmails'>
}

export const PROMOTION_ENTITY = 'employee_promotion'
export const PROMOTION_MODULE_CODE = 'hrms.promotions'
const WORKFLOW_KEY = 'promotion.approval_workflow'

const httpError = (statusCode: number, tag: string) => new HttpError({ statusCode, message: { tag }, description: tag })
const badRequest = (tag: string) => httpError(StatusCodes.BAD_REQUEST, tag)
const today = () => dayjs().format('YYYY-MM-DD')
const norm = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase()
const num = (value: unknown) => (value === null || value === undefined ? null : Number(value))

/* ------------------------------------------------------------------------------------------------ */
/* Configurations: the approval workflow applied to every promotion                                  */
/* ------------------------------------------------------------------------------------------------ */

export const loadPromotionSettings = async (deps: TPromotionDeps, transaction: Transaction) => {
  const moduleId = await deps.repo.findModuleIdByCode(PROMOTION_MODULE_CODE, transaction)
  const rows = moduleId ? await deps.repo.listSettings(moduleId, transaction) : []
  const workflowId = rows.find((row) => row.setting_key === WORKFLOW_KEY)?.approval_workflow_id ?? null
  const workflow = workflowId ? await deps.approvalRepo.getWorkflowWithSteps(workflowId, transaction) : null
  return {
    approval_workflow_id: workflowId,
    workflow: workflow
      ? {
          id: workflow.id,
          name: workflow.name,
          is_active: Boolean(workflow.is_active),
          steps: [...(workflow.approval_workflow_steps ?? [])].sort((a, b) => a.step_order - b.step_order).map((s) => ({ step_order: s.step_order, label: stepLabel(s) })),
        }
      : null,
  }
}

export const savePromotionSettings = async (input: { approval_workflow_id: number | null }, userId: number, deps: TPromotionDeps, transaction: Transaction) => {
  const moduleId = await deps.repo.findModuleIdByCode(PROMOTION_MODULE_CODE, transaction)
  if (!moduleId) throw httpError(StatusCodes.INTERNAL_SERVER_ERROR, 'Module is not configured')
  if (input.approval_workflow_id && !(await deps.repo.isWorkflowActive(input.approval_workflow_id, transaction))) throw badRequest('The approval workflow is not active')
  await deps.repo.upsertSetting(
    moduleId,
    { setting_key: WORKFLOW_KEY, setting_value: null, value_type: 'string', approval_workflow_id: input.approval_workflow_id, description: 'Promotion approval workflow' },
    userId,
    transaction,
  )
  return { success: true }
}

/* ------------------------------------------------------------------------------------------------ */
/* Serialising                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

const STATUS_LABELS: Record<EmployeePromotion['status'], string> = { pending: 'Pending approval', approved: 'Approved', declined: 'Declined', cancelled: 'Cancelled', effected: 'Effected' }

const statusText = (p: EmployeePromotion, approval?: ApprovalRequest | null) => {
  if (p.status === 'pending') {
    const described = describeApprovalStatus(approval)
    return { ...described, status_text: described.status_text ?? STATUS_LABELS.pending }
  }
  const scheduled = p.status === 'approved' && p.effective_date > today()
  return { status_text: scheduled ? 'Scheduled' : STATUS_LABELS[p.status], status_detail: null, current_step_label: null, current_approver: null }
}

const serialize = (p: EmployeePromotion, approval?: ApprovalRequest | null) => ({
  id: p.id,
  code: p.code,
  review_type: p.review_type,
  status: p.status,
  ...statusText(p, approval),
  effective_date: p.effective_date,
  notify_employee: Boolean(p.notify_employee),
  employee: p.employee
    ? { id: p.employee.id, code: p.employee.code, employee_name: p.employee.employee_name, department: p.employee.empDepartment?.name ?? null }
    : null,
  current_designation: p.current_designation?.name ?? null,
  current_annual_gross: num(p.current_annual_gross),
  new_designation: p.new_designation?.name ?? p.current_designation?.name ?? null,
  new_annual_gross: num(p.new_annual_gross),
  letter_template: p.letter_template?.name ?? null,
  letter_id: p.letter_id ?? null,
  created_at: (p as unknown as { created_at?: Date }).created_at ?? null,
})

const approvalsOf = async (ids: number[], deps: TPromotionDeps, transaction: Transaction) =>
  new Map((await deps.approvalRepo.getCurrentForEntities(PROMOTION_ENTITY, ids, transaction)).map((a) => [a.entity_id, a]))

/* ------------------------------------------------------------------------------------------------ */
/* Creating a promotion (single and bulk share this)                                                 */
/* ------------------------------------------------------------------------------------------------ */

type TCurrent = { id: number; emp_designation_id?: number; emp_gross_salary?: string }
type TProposal = { new_designation_id: number | null; new_annual_gross: number | null; effective_date: string; notify_employee: number; letter_template_id: number | null }

/**
 * Turns the wanted change into a promotion row; throws a message the caller shows against the right field.
 * A pay grade is the same thing as the pay group (designation), so only the group is chosen.
 */
const buildPromotion = (employee: TCurrent, proposal: TProposal, actorId: number): TPromotionCreate => {
  const { new_designation_id: group, new_annual_gross: gross } = proposal
  if (!group && gross === null) throw badRequest('Give a new pay group or an annual salary')
  if (!(group ?? employee.emp_designation_id)) throw badRequest('The employee has no pay group yet, select the new pay group')
  if (gross !== null && gross < 0) throw badRequest('The annual salary cannot be negative')

  const groupChanged = Boolean(group && group !== employee.emp_designation_id)
  const currentGross = num(employee.emp_gross_salary)
  const grossChanged = gross !== null && gross !== currentGross
  if (!groupChanged && !grossChanged) throw badRequest('Nothing changes for this employee')

  return {
    review_type: groupChanged ? 'promotion' : 'salary_review',
    employee_id: employee.id,
    current_designation_id: employee.emp_designation_id ?? null,
    current_annual_gross: currentGross,
    new_designation_id: group,
    new_annual_gross: gross,
    is_gross_edited: gross !== null ? 1 : 0,
    effective_date: proposal.effective_date,
    notify_employee: proposal.notify_employee,
    letter_template_id: proposal.letter_template_id,
    status: 'pending',
    created_by: actorId,
  }
}

/** The effective date has come: the employee record changes and the promotion becomes effected */
const applyIfDue = async (promotion: EmployeePromotion, actorId: number, deps: TPromotionDeps, transaction: Transaction) => {
  if (promotion.status !== 'approved' || promotion.effective_date > today()) return promotion.status
  await deps.repo.applyToEmployee(promotion, actorId, transaction)
  await deps.repo.update(promotion.id, { status: 'effected', updated_by: actorId }, transaction)
  // the employee is told, with the letter of the chosen template when there is one
  await issuePromotionLetter(promotion.id, actorId, deps, transaction)
  return 'effected' as const
}

/** Starts the approval workflow of the configuration; without one the promotion is approved at once */
const submit = async (promotion: EmployeePromotion, actorId: number, deps: TPromotionDeps, transaction: Transaction) => {
  const settings = await loadPromotionSettings(deps, transaction)
  let status: EmployeePromotion['status'] = 'approved'
  if (settings.approval_workflow_id) {
    const outcome = await startApproval(
      { moduleCode: PROMOTION_MODULE_CODE, entityType: PROMOTION_ENTITY, entityId: promotion.id, workflowId: settings.approval_workflow_id, requesterId: promotion.employee_id, initiatedBy: actorId },
      deps.approvalRepo,
      transaction,
    )
    status = outcome.status === 'declined' ? 'declined' : outcome.status === 'approved' ? 'approved' : 'pending'
  }
  if (status !== 'pending') await deps.repo.update(promotion.id, { status, updated_by: actorId }, transaction)
  promotion.status = status
  return applyIfDue(promotion, actorId, deps, transaction)
}

export type TPromotionCreateInput = {
  employee_id: number
  new_designation_id?: number | null
  new_annual_gross?: number | null
  effective_date: string
  notify_employee?: boolean
  letter_template_id?: number | null
}

export const promotionCreateUseCase = async (input: TPromotionCreateInput, actorId: number, deps: TPromotionDeps, transaction: Transaction) => {
  const employee = await deps.repo.getEmployee(input.employee_id, transaction)
  if (!employee) throw badRequest('Employee not found or not active')
  if ((await deps.repo.findOpenForEmployees([employee.id], transaction)).length) {
    throw httpError(StatusCodes.CONFLICT, 'This employee already has a promotion waiting for approval or for its effective date')
  }
  const data = buildPromotion(
    employee,
    {
      new_designation_id: input.new_designation_id ?? null,
      new_annual_gross: input.new_annual_gross ?? null,
      effective_date: input.effective_date,
      notify_employee: input.notify_employee === false ? 0 : 1,
      letter_template_id: input.letter_template_id ?? null,
    },
    actorId,
  )
  const created = await deps.repo.create(data, transaction)
  const status = await submit(created, actorId, deps, transaction)
  return { success: true, id: created.id, status }
}

/* ------------------------------------------------------------------------------------------------ */
/* Bulk promotion upload (History > Promote employee > Bulk promote)                                  */
/* ------------------------------------------------------------------------------------------------ */

type TKey = 'sn' | 'code' | 'name' | 'old_group' | 'old_grade' | 'new_group' | 'new_grade' | 'effective' | 'salary' | 'notify' | 'letter'

export const PROMOTION_TEMPLATE_FILE_NAME = 'bulk_add_promotion.csv'

/** Same columns, in the same order, as the bulk promotion template */
export const PROMOTION_BULK_COLUMNS: TBulkUploadColumn<TKey>[] = [
  { key: 'sn', header: 'SN' },
  { key: 'code', header: 'Staff ID', aliases: ['Employee Code'], required: true },
  { key: 'name', header: 'Staff name' },
  { key: 'old_group', header: 'Old pay group' },
  { key: 'old_grade', header: 'Old pay grade' },
  { key: 'new_group', header: 'New pay group' },
  { key: 'new_grade', header: 'New pay grade' },
  { key: 'effective', header: 'Effective date (dd/mm/yyyy)', aliases: ['Effective date'], required: true },
  { key: 'salary', header: 'Annual Salary', aliases: ['Annual Gross'] },
  { key: 'notify', header: 'Notify Employee', aliases: ['Notification'] },
  { key: 'letter', header: 'Letter Template' },
]

const DATE_FORMATS = ['DD/MM/YYYY', 'D/M/YYYY', 'DD-MM-YYYY', 'D-M-YYYY', 'YYYY-MM-DD']
const header = (key: TKey) => PROMOTION_BULK_COLUMNS.find((c) => c.key === key)!.header

export const promotionBulkTemplateUseCase = () => ({ fileName: PROMOTION_TEMPLATE_FILE_NAME, content: buildBulkUploadTemplateCsv(PROMOTION_BULK_COLUMNS) })

export const promotionBulkUploadUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; userId: number },
  deps: TPromotionDeps,
  transaction: Transaction,
) => {
  const rows = await parseBulkUploadFile(file, PROMOTION_BULK_COLUMNS)
  const text = (row: TBulkUploadRow<TKey>, key: TKey) => bulkCell.text(row.values[key], header(key))
  const column = (key: TKey) => [...new Set(rows.map((row) => text(row, key)).filter((v): v is string => Boolean(v)))]

  const employees = await deps.repo.findEmployeesByCodes(column('code'), transaction)
  const byCode = new Map<string, (typeof employees)[number]>()
  employees.forEach((e) => {
    byCode.set(norm(e.code), e)
    byCode.set(norm(e.code).replace(/^0+/, ''), e)
  })
  const findEmployee = (code: string) => byCode.get(norm(code)) ?? byCode.get(norm(code).replace(/^0+/, ''))

  // the pay grade columns hold the same names as the pay group columns, so both are looked up as pay groups
  const [groups, templates] = await Promise.all([
    deps.repo.findDesignations([...column('new_group'), ...column('old_group'), ...column('new_grade'), ...column('old_grade')], transaction),
    deps.repo.findTemplates(column('letter'), transaction),
  ])
  const open = new Set(await deps.repo.findOpenForEmployees(employees.map((e) => e.id), transaction))

  const repeated = new Map<string, number[]>()
  rows.forEach((row) => {
    const code = text(row, 'code')
    if (code) {
      const k = norm(code).replace(/^0+/, '')
      repeated.set(k, [...(repeated.get(k) ?? []), row.rowNumber])
    }
  })

  const lookup = <V extends { id: number }>(map: Map<string, V>, value: string | null, key: TKey, label: string): V | null => {
    if (!value) return null
    const found = map.get(norm(value))
    if (!found) throw new BulkUploadRowError(`${label} "${value}" was not found`, header(key), value)
    return found
  }

  const mapRow = (row: TBulkUploadRow<TKey>) => {
    const code = bulkCell.text(row.values.code, header('code'), true)!
    const same = repeated.get(norm(code).replace(/^0+/, ''))!
    if (same.length > 1) throw new BulkUploadRowError(`Staff ID is repeated in the file (rows ${same.join(', ')})`, header('code'), code)
    const employee = findEmployee(code)
    if (!employee) throw new BulkUploadRowError('Active employee not found for this Staff ID', header('code'), code)
    if (open.has(employee.id)) throw new BulkUploadRowError('This employee already has a promotion waiting for approval or for its effective date', header('code'), code)

    // a value in the pay grade column is the pay group; when both are filled they must agree
    const pick = (groupKey: TKey, gradeKey: TKey) => {
      const g = text(row, groupKey)
      const d = text(row, gradeKey)
      if (g && d && norm(g) !== norm(d)) throw new BulkUploadRowError('The pay group and pay grade must be the same', header(gradeKey), d)
      return lookup(groups, g ?? d, g ? groupKey : gradeKey, 'Pay group')
    }
    const oldGroup = pick('old_group', 'old_grade')
    if (oldGroup && employee.emp_designation_id !== oldGroup.id) throw new BulkUploadRowError('The old pay group is not the employee\'s current pay group', header('old_group'), oldGroup.name)
    const newGroup = pick('new_group', 'new_grade')
    const template = lookup(templates, text(row, 'letter'), 'letter', 'Letter template')
    const effective = bulkCell.date(row.values.effective, header('effective'), DATE_FORMATS, true)!
    const salary = bulkCell.number(row.values.salary, header('salary'))
    const notify = bulkCell.enum(row.values.notify, header('notify'), ['Y', 'N', 'Yes', 'No'])

    try {
      return buildPromotion(
        employee,
        {
          new_designation_id: newGroup?.id ?? null,
          new_annual_gross: salary,
          effective_date: effective,
          notify_employee: notify && notify.toLowerCase().startsWith('n') ? 0 : 1,
          letter_template_id: template?.id ?? null,
        },
        options.userId,
      )
    } catch (error) {
      throw new BulkUploadRowError(error instanceof HttpError ? String((error.message as { tag?: string }).tag ?? 'Invalid row') : 'Invalid row', header('new_group'), newGroup?.name ?? null)
    }
  }

  return processBulkUpload({
    rows,
    mapRow,
    dryRun: options.dryRun,
    persistRow: async ({ data }) => {
      const created = await deps.repo.create(data, transaction)
      await submit(created, options.userId, deps, transaction)
    },
  })
}

/* ------------------------------------------------------------------------------------------------ */
/* Masters, lists, detail                                                                            */
/* ------------------------------------------------------------------------------------------------ */

export const promotionMastersUseCase = async (deps: TPromotionDeps, transaction: Transaction) => {
  const [designations, templates] = await Promise.all([deps.repo.listDesignations(transaction), deps.repo.listTemplates(transaction)])
  return {
    pay_groups: designations.map((d) => ({ id: d.id, name: d.name })),
    letter_templates: templates.map((t) => ({ id: t.id, name: t.name })),
  }
}

/** current position of the employee shown on the Promote employee form */
export const promotionEmployeeUseCase = async (employeeId: number, deps: TPromotionDeps, transaction: Transaction) => {
  const e = await deps.repo.getEmployee(employeeId, transaction)
  if (!e) throw httpError(StatusCodes.NOT_FOUND, 'Employee not found')
  return {
    id: e.id,
    code: e.code,
    employee_name: e.employee_name,
    department: e.empDepartment?.name ?? null,
    pay_group: e.empDesignation ? { id: e.empDesignation.id, name: e.empDesignation.name } : null,
    annual_salary: num(e.emp_gross_salary),
  }
}

/** approved promotions whose date has come are applied when the screens load (there is no scheduler for them) */
export const applyDuePromotions = async (actorId: number, deps: TPromotionDeps, transaction: Transaction) => {
  for (const due of await deps.repo.listDue(today(), transaction)) await applyIfDue(due, actorId, deps, transaction)
}

export const promotionListUseCase = async (
  query: { page: number; pageSize: number; search?: string; status?: string; employeeId?: number },
  actorId: number,
  deps: TPromotionDeps,
  transaction: Transaction,
) => {
  await applyDuePromotions(actorId, deps, transaction)
  const result = await deps.repo.list(query, transaction)
  const approvals = await approvalsOf(result.rows.map((r) => r.id), deps, transaction)
  return { count: result.count, rows: result.rows.map((r) => serialize(r, approvals.get(r.id))) }
}

export const promotionGetUseCase = async (id: number, deps: TPromotionDeps, transaction: Transaction) => {
  const p = Number.isInteger(id) && id > 0 ? await deps.repo.getById(id, transaction) : null
  if (!p) throw httpError(StatusCodes.NOT_FOUND, 'Promotion not found')
  const approval = await deps.approvalRepo.getCurrent(PROMOTION_ENTITY, id, transaction)
  return { ...serialize(p, approval), approval: await getApprovalDetails({ entityType: PROMOTION_ENTITY, entityId: id }, deps.approvalRepo, transaction) }
}

export const promotionDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  deps: TPromotionDeps,
  transaction: Transaction,
) => {
  const p = await deps.repo.getById(id, transaction)
  if (!p) throw httpError(StatusCodes.NOT_FOUND, 'Promotion not found')
  if (p.status !== 'pending') throw badRequest('Only a promotion waiting for approval can be approved or declined')
  const entity = { entityType: PROMOTION_ENTITY, entityId: id, actorId, comment: input.comment }
  const outcome = input.decision === 'approve' ? await approveStep(entity, deps.approvalRepo, transaction) : await declineStep(entity, deps.approvalRepo, transaction)
  if (outcome.status === 'approved') {
    await deps.repo.update(id, { status: 'approved', updated_by: actorId }, transaction)
    p.status = 'approved'
    return { success: true, status: await applyIfDue(p, actorId, deps, transaction) }
  }
  if (outcome.status === 'declined') await deps.repo.update(id, { status: 'declined', updated_by: actorId }, transaction)
  return { success: true, status: outcome.status }
}

export const promotionCancelUseCase = async (id: number, actorId: number, deps: TPromotionDeps, transaction: Transaction) => {
  const p = await deps.repo.getById(id, transaction)
  if (!p) throw httpError(StatusCodes.NOT_FOUND, 'Promotion not found')
  if (!['pending', 'approved'].includes(p.status)) throw badRequest('Only a promotion that is not effected yet can be cancelled')
  if (p.status === 'pending') await cancelApproval({ entityType: PROMOTION_ENTITY, entityId: id, actorId }, deps.approvalRepo, transaction)
  await deps.repo.update(id, { status: 'cancelled', updated_by: actorId }, transaction)
  return { success: true }
}

/* ------------------------------------------------------------------------------------------------ */
/* Overview                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** this month, the last 3 months or this year */
const rangeOf = (unit: string): [dayjs.Dayjs, dayjs.Dayjs] =>
  unit === 'month'
    ? [dayjs().startOf('month'), dayjs().endOf('month')]
    : unit === 'quarter'
      ? [dayjs().startOf('month').subtract(2, 'month'), dayjs().endOf('month')]
      : [dayjs().startOf('year'), dayjs().endOf('year')]
const TENURE = [['Under 1 year', 0, 1], ['1 to 3 years', 1, 3], ['3 to 5 years', 3, 5], ['5 years or more', 5, 1000]] as const
const tally = (items: string[]) => Object.entries(items.reduce<Record<string, number>>((a, k) => ({ ...a, [k]: (a[k] ?? 0) + 1 }), {})).map(([name, count]) => ({ name, count }))

export const promotionOverviewUseCase = async (
  query: { range?: string; due?: string },
  actorId: number,
  deps: TPromotionDeps,
  transaction: Transaction,
) => {
  await applyDuePromotions(actorId, deps, transaction)
  const all = await deps.repo.listForOverview(transaction)
  const unit = ['month', 'quarter'].includes(query.range ?? '') ? (query.range as string) : 'year'
  const [rangeStart, rangeEnd] = rangeOf(unit)
  const from = rangeStart.format('YYYY-MM-DD')
  const to = rangeEnd.format('YYYY-MM-DD')
  const done = all.filter((p) => p.status !== 'pending')
  const inRange = done.filter((p) => p.effective_date >= from && p.effective_date <= to)

  const monthFrom = dayjs().startOf('month').format('YYYY-MM-DD')
  const monthTo = dayjs().endOf('month').format('YYYY-MM-DD')
  const dueThisMonth = done.filter((p) => p.effective_date >= monthFrom && p.effective_date <= monthTo)

  const pending = all.filter((p) => p.status === 'pending')
  const approvals = await approvalsOf(pending.map((p) => p.id), deps, transaction)
  const years = (p: EmployeePromotion) => (p.employee?.emp_join_date ? dayjs(p.effective_date).diff(dayjs(p.employee.emp_join_date), 'year', true) : null)

  return {
    range: { unit, from, to },
    total_promotions: inRange.length,
    employees_impacted: new Set(inRange.map((p) => p.employee_id)).size,
    by_department: tally(inRange.map((p) => p.employee?.empDepartment?.name ?? 'No department')).sort((a, b) => b.count - a.count),
    pending_requests: pending.slice(0, 10).map((p) => {
      const approval = approvals.get(p.id)
      const step = approval?.approval_request_steps?.find((s) => s.step_order === approval.current_step_order)
      return { ...serialize(p, approval), can_decide: Boolean(step && (!step.approver_id || step.approver_id === actorId)) }
    }),
    pending_count: pending.length,
    due_this_month: dueThisMonth.slice(0, 10).map((p) => serialize(p)),
    breakdown: {
      gender: tally(inRange.map((p) => (p.employee?.emp_per_gender ? String(p.employee.emp_per_gender) : 'Not stated'))),
      tenure: TENURE.map(([name, min, max]) => ({ name, count: inRange.filter((p) => { const y = years(p); return y !== null && y >= min && y < max }).length })),
    },
  }
}
