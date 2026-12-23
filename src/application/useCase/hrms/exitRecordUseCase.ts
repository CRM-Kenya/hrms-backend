import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { Op, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { mySqlExitRecordDataRepository as exitRecordData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlExitRecordDataRepository'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import { logger } from '@/infrastructure/helpers/logger'
import { sendReminderMail } from '@/application/utils/common/expiryReminderMailer'
import { loadTargets, saveTargets } from './exitTargets'
import { exitModuleId } from './exitSetupUseCase'
import { badRequestError, notFoundError } from './employeeCommon'

const CERTIFICATE = 'certificate_of_service'
type TPaging = { page: number; pageSize: number; search?: string }
const pageOf = ({ page, pageSize }: TPaging) => ({ offset: (page - 1) * pageSize, limit: pageSize })

const designationInclude = { model: exitRecordData.designation, as: 'empDesignation', attributes: ['id', 'name'] }
const employeeInclude = [
  designationInclude,
  { model: exitRecordData.department, as: 'empDepartment', attributes: ['id', 'name'] },
  { model: exitRecordData.employee, as: 'empSupervisorName', attributes: ['id', 'employee_name'] },
]
const EMPLOYEE_ATTRIBUTES = [
  'id',
  'code',
  'employee_name',
  'emp_department_id',
  'emp_designation_id',
  'emp_direct_supervisor_name_id',
  'emp_join_date',
  'emp_comm_business_email',
  'emp_comm_personal_email',
  'is_active',
  'final_settlement_date',
  'separation_master_id',
]

const findEmployee = async (id: number, transaction: Transaction) => {
  const employee = await exitRecordData.employee.findByPk(id, { attributes: EMPLOYEE_ATTRIBUTES, include: employeeInclude, transaction })
  if (!employee) throw notFoundError('Employee', id)
  return employee
}

const person = (e?: Employee | null) =>
  e
    ? {
        id: e.id,
        code: e.code,
        employee_name: e.employee_name,
        designation: e.empDesignation?.name ?? null,
        department: e.empDepartment?.name ?? null,
      }
    : null

/* --------------------------- certificate templates -------------------------- */

export type TCertificateTemplateInput = {
  /** the organization of a new template (the admin's only one when left out) */
  organization_id?: number | null
  name: string
  description?: string | null
  content: string
  background_image: string
  background_image_usage: 'letterhead' | 'watermark'
  signatory_employee_id?: number | null
  stakeholder_ids?: number[]
  signature_image?: string | null
  requires_approval?: boolean
  approval_workflow_id?: number | null
  page_margin?: string | null
}

const STAKEHOLDER_OWNER = 'hr_letter_templates'

const findTemplate = async (templateId: number, transaction: Transaction) => {
  const row = await exitRecordData.hrLetterTemplate.findOne({
    where: { template_id: templateId, letter_type: CERTIFICATE, is_active: 1 },
    include: [
      { model: exitRecordData.template, as: 'template' },
      { model: exitRecordData.employee, as: 'signatory_employee', attributes: ['id', 'employee_name'], include: [designationInclude] },
    ],
    transaction,
  })
  if (!row) throw notFoundError('Certificate template', templateId)
  return row
}

export const certificateTemplateListUseCase = async (query: TPaging, transaction: Transaction) => {
  const { rows, count } = await exitRecordData.hrLetterTemplate.findAndCountAll({
    where: { letter_type: CERTIFICATE, is_active: 1 },
    include: [{ model: exitRecordData.template, as: 'template', required: true, ...(query.search ? { where: { name: { [Op.like]: `%${query.search}%` } } } : {}) }],
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  return {
    count,
    rows: rows.map((r) => ({
      id: r.template_id,
      name: r.template.name,
      description: r.description,
      requires_approval: Boolean(r.requires_approval),
      updated_at: r.get('updated_at') ?? r.get('created_at'),
    })),
  }
}

export const certificateTemplateGetUseCase = async (id: number, transaction: Transaction) => {
  const row = await findTemplate(id, transaction)
  const targets = await loadTargets(STAKEHOLDER_OWNER, row.id, ['cc'], transaction)
  return {
    id: row.template_id,
    name: row.template.name,
    description: row.description,
    content: row.template.template,
    background_image: row.background_image,
    background_image_usage: row.background_image_usage,
    signatory_employee_id: row.signatory_employee_id,
    stakeholder_ids: targets.cc.employee_ids,
    signature_image: row.signature_image,
    requires_approval: Boolean(row.requires_approval),
    approval_workflow_id: row.approval_workflow_id,
    page_margin: row.page_margin,
  }
}

export const certificateTemplateSaveUseCase = async (
  id: number | null,
  input: TCertificateTemplateInput,
  actorId: number,
  transaction: Transaction,
) => {
  if (input.requires_approval && !input.approval_workflow_id) throw badRequestError('Select the approval workflow')
  const body = { name: input.name.trim(), subject: input.name.trim(), template: input.content }
  const settings = {
    description: input.description?.trim() || null,
    background_image: input.background_image,
    background_image_usage: input.background_image_usage,
    signatory_employee_id: input.signatory_employee_id ?? null,
    signature_image: input.signature_image ?? null,
    requires_approval: input.requires_approval ? 1 : 0,
    approval_workflow_id: input.requires_approval ? input.approval_workflow_id ?? null : null,
    page_margin: input.page_margin ?? null,
  }
  let row: HrLetterTemplate
  if (id) {
    row = await findTemplate(id, transaction)
    await row.template.update({ ...body, updated_by: actorId }, { transaction })
    await row.update({ ...settings, updated_by: actorId }, { transaction })
  } else {
    const template = await exitRecordData.template.create(
      { ...body, sub_category: 'Email', module_id: await exitModuleId(transaction), is_active: 1, created_by: actorId },
      { transaction },
    )
    row = await exitRecordData.hrLetterTemplate.create(
      { ...settings, organization_id: chooseOrganization(input.organization_id), template_id: template.id, letter_type: CERTIFICATE, is_active: 1, created_by: actorId },
      { transaction },
    )
  }
  await saveTargets(STAKEHOLDER_OWNER, row.id, { cc: { employee_ids: input.stakeholder_ids ?? [] } }, actorId, transaction)
  return { id: row.template_id }
}

export const certificateTemplateDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const row = await findTemplate(id, transaction)
  await row.update({ is_active: 0, updated_by: actorId }, { transaction })
  await row.template.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { id }
}

/* ---------------------------- certificate records --------------------------- */

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Replaces {placeholders} with escaped values; unknown ones are left as typed so HR can see them */
export const renderLetter = (content: string, values: Record<string, string | null | undefined>) =>
  content.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? escapeHtml(values[key] ?? '') : match))

const letterDate = (value?: string | Date | null) => (value ? dayjs(value).format('D MMMM YYYY') : '')

export const certificateListUseCase = async (query: TPaging & { status?: string }, transaction: Transaction) => {
  const { rows, count } = await exitRecordData.hrGeneratedLetter.findAndCountAll({
    where: { letter_type: CERTIFICATE, ...(query.status ? { status: query.status } : {}) },
    include: [
      {
        model: exitRecordData.employee,
        as: 'employee',
        attributes: EMPLOYEE_ATTRIBUTES,
        include: employeeInclude,
        required: true,
        ...(query.search ? { where: { employee_name: { [Op.like]: `%${query.search}%` } } } : {}),
      },
      { model: exitRecordData.template, as: 'template', attributes: ['id', 'name'] },
    ],
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  return {
    count,
    rows: rows.map((r) => ({
      id: r.id,
      employee: person(r.employee),
      template_name: r.template?.name ?? null,
      status: r.status,
      content: r.content,
      created_at: r.get('created_at'),
      sent_at: r.sent_at,
    })),
  }
}

export const certificateCreateUseCase = async (input: { employee_id: number; template_id: number }, actorId: number, transaction: Transaction) => {
  const employee = await findEmployee(input.employee_id, transaction)
  if (employee.is_active) throw badRequestError('A certificate of service is issued to employees who have left')
  const template = await findTemplate(input.template_id, transaction)
  const signatory = template.signatory_employee
  const names = employee.employee_name.trim().split(/\s+/)
  const content = renderLetter(template.template.template, {
    full_name: employee.employee_name,
    first_name: names[0],
    last_name: names.length > 1 ? names[names.length - 1] : '',
    staff_id: employee.code,
    employment_date: letterDate(employee.emp_join_date),
    job_role: employee.empDesignation?.name,
    last_day_at_work: letterDate(employee.final_settlement_date),
    department: employee.empDepartment?.name,
    paygrade: employee.empDesignation?.name,
    supervisor_name: employee.empSupervisorName?.employee_name,
    company_name: 'Grant Thornton',
    current_date: letterDate(new Date()),
    current_year: String(dayjs().year()),
    signatory: signatory?.employee_name,
    signatory_job_role: signatory?.empDesignation?.name,
  })
  const letter = await exitRecordData.hrGeneratedLetter.create(
    {
      template_id: input.template_id,
      letter_type: CERTIFICATE,
      employee_id: employee.id,
      content,
      status: template.requires_approval ? 'pending_approval' : 'approved',
      created_by: actorId,
    },
    { transaction },
  )
  await exitRecordData.exitRequest.update({ certificate_letter_id: letter.id }, { where: { employee_id: employee.id, status: 'exited' }, transaction })
  return { id: letter.id, status: letter.status }
}

/**
 * When an employee has left, the Certificate of Service is made at once if the exit policy of the request asks for it
 * (send_certificate_of_service with a template). It then waits for approval or is ready to send, like one made by hand.
 * A missing / switched off template must never stop the exit, so a failure is only logged.
 */
export const issueCertificateOnExitUseCase = async (
  request: { id: number; employee_id: number; policy_id?: number | null; certificate_letter_id?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  if (!request.policy_id || request.certificate_letter_id) return null
  const detail = await exitRecordData.hrExitPolicyDetail.findOne({ where: { policy_id: request.policy_id }, attributes: ['send_certificate_of_service', 'certificate_template_id'], transaction })
  if (!detail?.send_certificate_of_service || !detail.certificate_template_id) return null
  try {
    const created = await certificateCreateUseCase({ employee_id: request.employee_id, template_id: Number(detail.certificate_template_id) }, actorId, transaction)
    await exitRecordData.exitRequest.update({ certificate_letter_id: created.id }, { where: { id: request.id }, transaction })
    return created
  } catch (error) {
    logger.warn(`Certificate of Service of exit request ${request.id} was not made: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}

export type TCertificateAction = 'approve' | 'decline' | 'cancel' | 'send'

const TRANSITIONS: Record<TCertificateAction, { from: HrGeneratedLetter['status'][]; to: HrGeneratedLetter['status'] }> = {
  approve: { from: ['pending_approval'], to: 'approved' },
  decline: { from: ['pending_approval'], to: 'rejected' },
  cancel: { from: ['pending_approval', 'approved'], to: 'cancelled' },
  send: { from: ['approved', 'sent'], to: 'sent' },
}

export const certificateActionUseCase = async (id: number, action: TCertificateAction, actorId: number, transaction: Transaction) => {
  const letter = await exitRecordData.hrGeneratedLetter.findOne({ where: { id, letter_type: CERTIFICATE }, transaction })
  if (!letter) throw notFoundError('Certificate', id)
  const { from, to } = TRANSITIONS[action]
  if (!from.includes(letter.status)) throw badRequestError(`A ${letter.status.replace('_', ' ')} certificate cannot be ${to}`)
  if (action === 'send') {
    const employee = await findEmployee(Number(letter.employee_id), transaction)
    const email = employee.emp_comm_personal_email || employee.emp_comm_business_email
    if (!email) throw badRequestError('This employee has no e-mail address')
    await sendReminderMail([email], 'Certificate of Service', letter.content ?? '')
    await letter.update({ status: to, delivery_mode: 'email', sent_at: new Date(), updated_by: actorId }, { transaction })
  } else await letter.update({ status: to, updated_by: actorId }, { transaction })
  return { id, status: to }
}

/* ------------------------------- exit history ------------------------------- */

const findExit = (employeeId: number, transaction: Transaction) =>
  exitRecordData.exitRequest.findOne({ where: { employee_id: employeeId, status: 'exited' }, order: [['id', 'DESC']], transaction })

export const exitChangeModeUseCase = async (
  employeeId: number,
  input: { exit_mode_id: number; reason?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const employee = await findEmployee(employeeId, transaction)
  if (employee.is_active) throw badRequestError('This employee has not left')
  const mode = await exitRecordData.mSeparationMaster.findOne({ where: { id: input.exit_mode_id, is_active: 1 }, transaction })
  if (!mode) throw notFoundError('Exit mode', input.exit_mode_id)
  const old = employee.separation_master_id
    ? await exitRecordData.mSeparationMaster.findByPk(employee.separation_master_id, { transaction })
    : null
  await employee.update({ separation_master_id: mode.id, updated_by: actorId }, { transaction })
  const request = await findExit(employeeId, transaction)
  if (request) {
    await request.update({ exit_mode_id: mode.id, updated_by: actorId }, { transaction })
    await exitRecordData.exitRequestChangeLog.create(
      {
        exit_request_id: request.id,
        change_type: 'exit_mode',
        old_value: old?.name?.slice(0, 100) ?? null,
        new_value: mode.name.slice(0, 100),
        reason: input.reason || null,
        status: 'applied',
        created_by: actorId,
      },
      { transaction },
    )
  }
  return { employee_id: employeeId }
}

export const exitReinstateUseCase = async (
  employeeId: number,
  input: { remark: string; contract: 'maintained' | 'new' },
  actorId: number,
  transaction: Transaction,
) => {
  const employee = await findEmployee(employeeId, transaction)
  if (employee.is_active) throw badRequestError('This employee is already active')
  const request = await findExit(employeeId, transaction)
  if (!request) throw badRequestError('Only exits recorded in Exit Management can be re-instated here')
  await exitRecordData.employee.update(
    { is_active: 1, separation_master_id: null, final_settlement_date: null, updated_by: actorId } as never,
    { where: { id: employeeId }, transaction },
  )
  await request.update({ status: 'reinstated', updated_by: actorId }, { transaction })
  await exitRecordData.exitRequestChangeLog.create(
    {
      exit_request_id: request.id,
      change_type: 'reinstatement',
      old_value: 'exited',
      new_value: input.contract === 'new' ? 'New contract' : 'Previous contract maintained',
      reason: input.remark,
      status: 'applied',
      created_by: actorId,
    },
    { transaction },
  )
  return { employee_id: employeeId }
}

export const exitReinstatedListUseCase = async (query: TPaging, transaction: Transaction) => {
  const { rows, count } = await exitRecordData.exitRequest.findAndCountAll({
    where: { status: 'reinstated' },
    include: [
      {
        model: exitRecordData.employee,
        as: 'employee',
        attributes: EMPLOYEE_ATTRIBUTES,
        include: employeeInclude,
        required: true,
        ...(query.search ? { where: { employee_name: { [Op.like]: `%${query.search}%` } } } : {}),
      },
      { model: exitRecordData.mSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] },
      { model: exitRecordData.exitRequestChangeLog, as: 'exit_request_change_logs', required: false, where: { change_type: 'reinstatement' } },
    ],
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  const actorIds = rows.map((r) => r.exit_request_change_logs?.[0]?.created_by).filter((v): v is number => Boolean(v))
  const actors = actorIds.length
    ? await exitRecordData.employee.findAll({ where: { id: { [Op.in]: actorIds } }, attributes: ['id', 'employee_name'], transaction })
    : []
  return {
    count,
    rows: rows.map((r) => {
      const log = r.exit_request_change_logs?.[0]
      return {
        exit_request_id: r.id,
        employee: person(r.employee),
        exit_mode: r.exit_mode?.name ?? null,
        exited_on: r.last_working_day,
        reinstated_by: actors.find((a) => a.id === log?.created_by)?.employee_name ?? null,
        reinstated_on: log?.get('created_at') ?? null,
        contract: log?.new_value ?? null,
        remark: log?.reason ?? null,
      }
    }),
  }
}

export type TUploadRow = { employee_code: string; exit_mode: string; last_working_day: string }

/** "Upload exit": records exits that already happened. Rows with a problem are reported and skipped */
export const exitUploadUseCase = async (input: { rows: TUploadRow[] }, actorId: number, transaction: Transaction) => {
  const modes = await exitRecordData.mSeparationMaster.findAll({ transaction })
  const errors: { row: number; reason: string }[] = []
  let uploaded = 0
  for (const [index, row] of input.rows.entries()) {
    const fail = (reason: string) => errors.push({ row: index + 1, reason })
    const employee = await exitRecordData.employee.findOne({ where: { code: row.employee_code.trim() }, transaction })
    const mode = modes.find((m) => m.name.toLowerCase() === row.exit_mode.trim().toLowerCase())
    if (!employee) fail(`No employee with code ${row.employee_code}`)
    else if (!employee.is_active) fail(`${row.employee_code} has already left`)
    else if (!mode) fail(`Unknown exit mode "${row.exit_mode}"`)
    else if (dayjs(row.last_working_day).isAfter(dayjs(), 'day')) fail('The last day of work is in the future')
    else if (await exitRecordData.exitRequest.count({ where: { employee_id: employee.id, status: { [Op.in]: ['pending', 'approved', 'ongoing'] } }, transaction })) {
      fail(`${row.employee_code} has an open exit request`)
    } else {
      await exitRecordData.exitRequest.create(
        {
          employee_id: employee.id,
          initiator_id: actorId,
          initiator_type: 'administrator',
          exit_mode_id: mode.id,
          request_date: dayjs().format('YYYY-MM-DD'),
          last_working_day: row.last_working_day,
          status: 'exited',
          source: 'bulk_upload',
          exited_at: new Date(),
          created_by: actorId,
        },
        { transaction },
      )
      await employee.update({ is_active: 0, separation_master_id: mode.id, final_settlement_date: row.last_working_day as never, updated_by: actorId }, { transaction })
      uploaded += 1
    }
  }
  return { uploaded, errors }
}
