import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { mySqlLetterDataRepository as letterData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLetterDataRepository'
import type { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import type { HrGeneratedLetter } from '@/infrastructure/orm/sqlize/models/HrGeneratedLetter'
import type { OnboardingApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingApplicant'
import { EmployeeConfirmation } from '@/infrastructure/orm/sqlize/models/EmployeeConfirmation'
import { MySqlApprovalRequestRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlApprovalRequestRepository'
import { approveStep, cancelApproval, declineStep, describeApprovalStatus, startApproval } from '../approvalEngine'
import { sendReminderMail } from '@/application/utils/common/expiryReminderMailer'
import { badRequestError, conflictError, notFoundError } from '../employeeCommon'
import { renderLetter } from '../exitRecordUseCase'
import {
  departmentInclude,
  designationInclude,
  employeeRef,
  fileUrl,
  flag,
  letterDate,
  money,
  numberOrNull,
  organizationCondition,
  pageOf,
  TPaging,
  today,
} from './onboardingCommon'

export type TLetterType = 'offer_letter' | 'confirmation_letter' | 'training_certificate' | 'promotion_letter' | 'salary_review_letter'
export const LETTER_TYPES: TLetterType[] = ['offer_letter', 'confirmation_letter', 'training_certificate', 'promotion_letter', 'salary_review_letter']

const approvalRepo = MySqlApprovalRequestRepository
/** approval cycles of generated letters (approval_requests.entity_type) and their modules (m_module.code) */
const LETTER_ENTITY = 'hr_generated_letter'
const MODULE_CODE: Record<TLetterType, string> = {
  offer_letter: 'hrms.onboarding.offer_letter',
  confirmation_letter: 'hrms.onboarding.confirmation_letter',
  training_certificate: 'hrms.training.certificate',
  // made after the promotion was approved, so the letter has no approval of its own
  promotion_letter: 'hrms.promotions',
  salary_review_letter: 'hrms.promotions',
}
const CODE_PREFIX: Record<TLetterType, string> = { offer_letter: 'OFL', confirmation_letter: 'CNL', training_certificate: 'TRC', promotion_letter: 'PRL', salary_review_letter: 'SRL' }
const LABEL: Record<TLetterType, string> = { offer_letter: 'Offer letter', confirmation_letter: 'Confirmation letter', training_certificate: 'Training certificate', promotion_letter: 'Promotion letter', salary_review_letter: 'Salary review letter' }

/* -------------------------------- placeholders -------------------------------- */

const toKey = (label: string) =>
  label
    .toLowerCase()
    .replace(/'s\b/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')

const COMMON_PLACEHOLDERS = [
  'Full Name',
  'First Name',
  'Surname',
  'Title',
  'Job Title',
  'Department',
  'Reporting Line',
  "Line Manager's Job Title",
  'Office Location',
  'Pay Grade',
  'Employment Status',
  'Email',
  'Phone Number',
  'Address',
  'Postal Address',
  'National ID',
  'Country',
  'State',
  'City',
  'Basic Monthly Amount',
  'Annual Gross',
  'Currency In Abbreviation',
  'Company Name',
  'Company Logo',
  'Current Date',
  'Signatory',
  "Signatory's Job Role",
  'Signature',
  "Sender's Name",
  "Sender's Job Title",
]
const PLACEHOLDERS: Record<TLetterType, string[]> = {
  offer_letter: [
    ...COMMON_PLACEHOLDERS,
    'Start Date',
    'Annual Leave Days',
    'Acceptance Period',
    'In Lieu Of Notice Period',
    'In Lieu Of Notice Amount',
  ],
  confirmation_letter: [...COMMON_PLACEHOLDERS, 'Staff ID', 'Employment Date', 'Probation Start Date', 'Confirmation Date'],
  training_certificate: [
    ...COMMON_PLACEHOLDERS,
    'Staff ID',
    'Training Title',
    'Training Code',
    'Training Provider',
    'Training Venue',
    'Training Start Date',
    'Training End Date',
    'Training Dates',
    'CPD Hours',
  ],
  promotion_letter: [...COMMON_PLACEHOLDERS, 'Staff ID', 'Previous Pay Grade', 'New Pay Grade', 'Previous Annual Gross', 'New Annual Gross', 'Effective Date'],
  salary_review_letter: [...COMMON_PLACEHOLDERS, 'Staff ID', 'Previous Annual Gross', 'New Annual Gross', 'Effective Date'],
}

export const letterPlaceholdersUseCase = (letterType: TLetterType) =>
  (PLACEHOLDERS[letterType] ?? COMMON_PLACEHOLDERS).map((label) => ({ key: toKey(label), label }))

/* ------------------------------- letter templates ------------------------------ */

const templateIncludes = [
  { model: letterData.template, as: 'template', required: true },
  { model: letterData.employee, as: 'signatory_employee', attributes: ['id', 'code', 'employee_name', 'emp_designation_id', 'emp_department_id'], include: [designationInclude, departmentInclude] },
  { model: letterData.approvalWorkflow, as: 'approval_workflow', attributes: ['id', 'name'] },
]

/** the letter template of a public id (templates.id, like the exit certificates) */
export const findLetterTemplate = async (templateId: number, letterType: TLetterType | null, transaction: Transaction) => {
  const row = await letterData.hrLetterTemplate.findOne({
    where: { template_id: templateId, ...(letterType ? { letter_type: letterType } : { letter_type: { [Op.in]: LETTER_TYPES } }), is_active: { [Op.in]: [0, 1] } },
    include: templateIncludes,
    transaction,
  })
  if (!row || !row.template?.is_active) throw notFoundError('Letter template', templateId)
  return row
}

const templateOut = (r: HrLetterTemplate) => ({
  id: r.template_id,
  organization_id: r.organization_id ?? null,
  letter_type: r.letter_type as TLetterType,
  name: r.template.name,
  description: r.description,
  welcome_message: r.welcome_message,
  content: r.template.template,
  background_image: fileUrl(r.background_image),
  background_image_usage: r.background_image_usage,
  signatory_employee_id: r.signatory_employee_id,
  signatory_employee: employeeRef(r.signatory_employee),
  signature_image: fileUrl(r.signature_image),
  requires_approval: r.requires_approval,
  approval_workflow_id: r.approval_workflow_id,
  approval_workflow: r.approval_workflow ? { id: r.approval_workflow.id, name: r.approval_workflow.name } : null,
  expiry_days: r.expiry_days,
  page_margin: r.page_margin,
  is_active: r.is_active,
  created_at: r.get('created_at'),
})

export const letterTemplateListUseCase = async (query: TPaging & { letter_type: TLetterType }, transaction: Transaction) => {
  const { rows, count } = await letterData.hrLetterTemplate.findAndCountAll({
    where: { letter_type: query.letter_type, is_active: { [Op.in]: [0, 1] } },
    include: [
      { ...templateIncludes[0]!, where: { is_active: 1, ...(query.search ? { name: { [Op.like]: `%${query.search}%` } } : {}) } },
      templateIncludes[1]!,
      templateIncludes[2]!,
    ],
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  return { count, rows: rows.map(templateOut) }
}

export const letterTemplateGetUseCase = async (id: number, transaction: Transaction) => templateOut(await findLetterTemplate(id, null, transaction))

/** the multipart body of the template form (text fields) and the S3 keys of the images just uploaded */
export type TLetterTemplateBody = Record<string, unknown>
export type TLetterTemplateImages = { background_image?: string | null; signature_image?: string | null }

export const letterTemplateSaveUseCase = async (
  id: number | null,
  body: TLetterTemplateBody,
  images: TLetterTemplateImages,
  actorId: number,
  transaction: Transaction,
) => {
  const text = (key: string) => (typeof body[key] === 'string' ? (body[key] as string).trim() : '')
  const letterType = text('letter_type') as TLetterType
  if (!LETTER_TYPES.includes(letterType)) throw badRequestError('Choose the letter type')
  const name = text('name')
  if (!name) throw badRequestError('Enter the template name')
  if (name.length > 250) throw badRequestError('The template name is too long')
  const content = typeof body.content === 'string' ? body.content : ''
  if (!content.replace(/<[^>]*>|&nbsp;/g, '').trim()) throw badRequestError('Write the letter content')
  const requiresApproval = flag(body.requires_approval)
  const workflowId = numberOrNull(body.approval_workflow_id, 'Approval workflow')
  if (requiresApproval && !workflowId) throw badRequestError('Choose the approval workflow')
  if (workflowId && requiresApproval) {
    const workflow = await letterData.approvalWorkflow.findOne({ where: { id: workflowId, is_active: 1 }, attributes: ['id'], transaction })
    if (!workflow) throw badRequestError('The approval workflow is not active')
  }
  const signatoryId = numberOrNull(body.signatory_employee_id, 'Signatory')
  if (!signatoryId) throw badRequestError('Choose the signatory')
  const expiryDays = numberOrNull(body.expiry_days, 'Offer expiry in days')
  if (letterType === 'offer_letter' && (!expiryDays || expiryDays < 1)) throw badRequestError('Enter the offer expiry in days')
  const usage = text('background_image_usage') || null
  if (usage && !['letterhead', 'watermark'].includes(usage)) throw badRequestError('Use the image as a letterhead or a watermark')
  const margin = text('page_margin') || 'normal'
  if (!['narrow', 'normal', 'wide'].includes(margin)) throw badRequestError('Choose a page margin')

  const settings: Record<string, unknown> = {
    description: text('description').slice(0, 500) || null,
    welcome_message: text('welcome_message') || null,
    background_image_usage: usage,
    signatory_employee_id: signatoryId,
    requires_approval: requiresApproval,
    approval_workflow_id: requiresApproval ? workflowId : null,
    expiry_days: expiryDays,
    page_margin: margin,
    is_active: body.is_active === undefined ? 1 : flag(body.is_active),
  }
  for (const key of ['background_image', 'signature_image'] as const) {
    if (images[key]) settings[key] = images[key]
    else if (flag(body[`remove_${key}`])) settings[key] = null
  }
  const templateBody = { name, subject: name, template: content }

  if (id) {
    const row = await findLetterTemplate(id, letterType, transaction)
    await row.template.update({ ...templateBody, updated_by: actorId }, { transaction })
    await row.update({ ...settings, updated_by: actorId }, { transaction })
    return templateOut(await findLetterTemplate(id, letterType, transaction))
  }
  const template = await letterData.template.create({ ...templateBody, sub_category: 'Email', is_active: 1, created_by: actorId } as never, { transaction })
  await letterData.hrLetterTemplate.create(
    { ...settings, organization_id: chooseOrganization(body.organization_id), template_id: template.id, letter_type: letterType, created_by: actorId } as never,
    { transaction },
  )
  return templateOut(await findLetterTemplate(template.id, letterType, transaction))
}

export const letterTemplateDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const row = await findLetterTemplate(id, null, transaction)
  const waiting = await letterData.hrGeneratedLetter.count({ where: { template_id: id, status: { [Op.in]: ['pending_approval', 'approved'] } }, transaction })
  if (waiting) throw conflictError('Letters made from this template are still waiting to be sent: send or cancel them first')
  await row.update({ is_active: 0, updated_by: actorId }, { transaction })
  await row.template.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { id }
}

/** the active template of a letter type for an organization (its own first, then a shared one) */
export const activeLetterTemplate = async (letterType: TLetterType, organizationId: number | null, transaction: Transaction) => {
  const rows = await letterData.hrLetterTemplate.findAll({
    where: { letter_type: letterType, is_active: 1, [Op.or]: [{ organization_id: null }, ...(organizationId ? [{ organization_id: organizationId }] : [])] },
    include: [{ model: letterData.template, as: 'template', required: true, where: { is_active: 1 }, attributes: ['id'] }],
    order: [['id', 'DESC']],
    transaction,
  })
  return rows.find((r) => r.organization_id === organizationId) ?? rows[0] ?? null
}

/* ------------------------------ generated letters ------------------------------ */

const applicantLetterIncludes = [
  { model: letterData.designation, as: 'designation', attributes: ['id', 'name'] },
  { model: letterData.mJobRoles, as: 'job_role', attributes: ['id', 'name'] },
  { model: letterData.department, as: 'department', attributes: ['id', 'name'] },
  { model: letterData.mOffices, as: 'office', attributes: ['id', 'name'] },
  { model: letterData.mCountries, as: 'country', attributes: ['id', 'name'] },
  { model: letterData.mState, as: 'state', attributes: ['id', 'name'] },
  { model: letterData.mCity, as: 'city', attributes: ['id', 'name'] },
  { model: letterData.employee, as: 'reporting_line', attributes: ['id', 'employee_name', 'emp_designation_id'], include: [designationInclude] },
]

const organizationName = async (organizationId: number | null | undefined, transaction: Transaction) => {
  if (!organizationId) return { name: 'Grant Thornton', logo: '' }
  const org = await letterData.organization.findByPk(organizationId, { transaction })
  const row = org?.get({ plain: true }) as Record<string, unknown> | undefined
  const name = String(row?.name ?? row?.org_name ?? row?.organization_name ?? 'Grant Thornton')
  const logo = row?.org_logo ? `<img src="${fileUrl(String(row.org_logo))}" alt="${name}" style="max-height:60px" />` : ''
  return { name, logo }
}

/** placeholder values common to every letter: company, signatory, sender, date */
export const commonValues = async (template: HrLetterTemplate, organizationId: number | null, actorId: number, transaction: Transaction) => {
  const signatory = template.signatory_employee
  const sender = await letterData.employee.findByPk(actorId, { attributes: ['id', 'employee_name', 'emp_designation_id'], include: [designationInclude], transaction })
  const company = await organizationName(organizationId, transaction)
  const signature = template.signature_image ? `<img src="${fileUrl(template.signature_image)}" alt="Signature" style="max-height:70px" />` : ''
  return {
    values: {
      company_name: company.name,
      current_date: letterDate(new Date()),
      signatory: signatory?.employee_name,
      signatory_job_role: signatory?.empDesignation?.name,
      sender_name: sender?.employee_name,
      sender_job_title: sender?.empDesignation?.name,
      currency_in_abbreviation: 'KES',
    } as Record<string, string | null | undefined>,
    // HTML values (already safe, not escaped)
    html: { company_logo: company.logo, signature },
  }
}

export const render = (content: string, values: Record<string, string | null | undefined>, html: Record<string, string>) =>
  renderLetter(content, values).replace(/\{(\w+)\}/g, (match, key: string) => (key in html ? html[key]! : match))

export const nameParts = (full: string) => {
  const names = full.trim().split(/\s+/)
  return { first: names[0] ?? '', last: names.length > 1 ? names[names.length - 1]! : '' }
}

/** Offer letter of an applicant: rendered from the template, then waiting for approval or ready to send */
export const generateOfferLetter = async (applicantId: number, actorId: number, transaction: Transaction, templateId?: number | null) => {
  const applicant = await letterData.onboardingApplicant.findByPk(applicantId, { include: applicantLetterIncludes, transaction })
  if (!applicant) throw notFoundError('Applicant', applicantId)
  const open = await letterData.hrGeneratedLetter.findOne({
    where: { applicant_id: applicantId, letter_type: 'offer_letter', status: { [Op.in]: ['draft', 'pending_approval', 'approved', 'sent', 'accepted'] } },
    attributes: ['id'],
    transaction,
  })
  if (open) return { id: open.id, created: false }
  const template = templateId
    ? await findLetterTemplate(templateId, 'offer_letter', transaction)
    : await (async () => {
        const active = await activeLetterTemplate('offer_letter', applicant.organization_id ?? null, transaction)
        if (!active) throw badRequestError('Create an active offer letter template first (Onboarding > Offer letter templates)')
        return findLetterTemplate(active.template_id, 'offer_letter', transaction)
      })()
  const common = await commonValues(template, applicant.organization_id ?? null, actorId, transaction)
  const fullName = [applicant.first_name, applicant.last_name].filter(Boolean).join(' ')
  const basic = applicant.basic_monthly_amount === null || applicant.basic_monthly_amount === undefined ? null : Number(applicant.basic_monthly_amount)
  const content = render(
    template.template.template ?? '',
    {
      ...common.values,
      full_name: fullName,
      first_name: applicant.first_name,
      surname: applicant.last_name,
      title: applicant.title,
      job_title: applicant.designation?.name ?? applicant.job_role?.name,
      job_description: applicant.job_role?.name,
      pay_grade: applicant.designation?.name,
      department: applicant.department?.name,
      reporting_line: applicant.reporting_line?.employee_name,
      line_manager_job_title: applicant.reporting_line?.empDesignation?.name,
      office_location: applicant.office?.name,
      employment_status: applicant.employment_status,
      email: applicant.email,
      phone_number: applicant.phone_number,
      address: applicant.address,
      postal_address: applicant.postal_address,
      national_id: applicant.national_id,
      country: applicant.country?.name,
      state: applicant.state?.name,
      city: applicant.city?.name,
      start_date: letterDate(applicant.resumption_date),
      basic_monthly_amount: money(basic),
      annual_gross: basic === null ? '' : money(basic * 12),
      compensation_and_benefits: basic === null ? '' : `KES ${money(basic)} per month`,
      annual_leave_days: applicant.annual_leave_days === null || applicant.annual_leave_days === undefined ? '' : String(Number(applicant.annual_leave_days)),
      acceptance_period: template.expiry_days ? `${template.expiry_days} days` : '',
      in_lieu_of_notice_period: applicant.resignation_notice_period ? `${applicant.resignation_notice_period} days` : '',
      in_lieu_of_notice_amount: money(applicant.in_lieu_of_notice_amount),
      currency_in_words: 'Kenya Shillings',
    },
    common.html,
  )
  const letter = await createLetter('offer_letter', template, { applicant_id: applicant.id, employee_id: null, entity_type: 'onboarding_applicant', entity_id: applicant.id }, content, actorId, transaction)
  return { id: letter.id, created: true }
}

/** Confirmation letter of an employee whose probation is confirmed */
export const generateConfirmationLetter = async (
  employeeId: number,
  templateId: number,
  confirmation: EmployeeConfirmation | null,
  actorId: number,
  transaction: Transaction,
) => {
  const employee = await letterData.employee.findByPk(employeeId, {
    include: [designationInclude, departmentInclude, { model: letterData.employee, as: 'empSupervisorName', attributes: ['id', 'employee_name', 'emp_designation_id'] }],
    transaction,
  })
  if (!employee) throw notFoundError('Employee', employeeId)
  // the line manager's job title is read apart: nesting it in the employee query clashes with the employee's own designation join
  const managerDesignation = employee.empSupervisorName?.emp_designation_id
    ? (await letterData.designation.findByPk(employee.empSupervisorName.emp_designation_id, { attributes: ['name'], transaction }))?.name
    : undefined
  const template = await findLetterTemplate(templateId, 'confirmation_letter', transaction)
  const common = await commonValues(template, employee.emp_doc_sponsor_id ?? null, actorId, transaction)
  const { first, last } = nameParts(employee.employee_name)
  const raw = employee.get({ plain: true }) as Record<string, unknown>
  const basic = raw.emp_basic_salary === null || raw.emp_basic_salary === undefined ? null : Number(raw.emp_basic_salary)
  const content = render(
    template.template.template ?? '',
    {
      ...common.values,
      full_name: employee.employee_name,
      first_name: first,
      surname: last,
      title: raw.title as string | null,
      staff_id: employee.code,
      job_title: employee.empDesignation?.name,
      pay_grade: employee.empDesignation?.name,
      department: employee.empDepartment?.name,
      reporting_line: employee.empSupervisorName?.employee_name,
      line_manager_job_title: managerDesignation,
      email: (raw.emp_comm_business_email || raw.emp_comm_personal_email) as string | null,
      phone_number: raw.emp_comm_tel_number as string | null,
      address: raw.emp_comm_home_address as string | null,
      national_id: raw.national_id as string | null,
      employment_status: 'Confirmed',
      employment_date: letterDate(employee.emp_join_date),
      probation_start_date: letterDate(confirmation?.probation_start_date),
      confirmation_date: letterDate(confirmation?.confirmed_date ?? (raw.confirmation_date as string | null) ?? new Date()),
      basic_monthly_amount: money(basic),
      annual_gross: basic === null ? '' : money(basic * 12),
    },
    common.html,
  )
  const letter = await createLetter('confirmation_letter', template, { applicant_id: null, employee_id: employee.id, entity_type: confirmation ? 'employee_confirmation' : null, entity_id: confirmation?.id ?? null }, content, actorId, transaction)
  if (confirmation) await confirmation.update({ letter_id: letter.id, updated_by: actorId }, { transaction })
  return letter
}

export const createLetter = async (
  letterType: TLetterType,
  template: HrLetterTemplate,
  subject: { applicant_id: number | null; employee_id: number | null; entity_type: string | null; entity_id: number | null },
  content: string,
  actorId: number,
  transaction: Transaction,
  options: { skipApproval?: boolean } = {},
) => {
  const needsApproval = !options.skipApproval && Boolean(template.requires_approval && template.approval_workflow_id)
  const letter = await letterData.hrGeneratedLetter.create(
    { template_id: template.template_id, letter_type: letterType, ...subject, content, status: needsApproval ? 'pending_approval' : 'approved', created_by: actorId } as never,
    { transaction },
  )
  await letter.update({ code: `${CODE_PREFIX[letterType]}${String(letter.id).padStart(6, '0')}` }, { transaction })
  if (needsApproval) {
    const outcome = await startApproval(
      {
        moduleCode: MODULE_CODE[letterType],
        entityType: LETTER_ENTITY,
        entityId: letter.id,
        workflowId: template.approval_workflow_id!,
        policyId: null,
        // the employee a confirmation letter is about; an applicant is not an employee yet, so the HR user who made it
        requesterId: subject.employee_id ?? actorId,
        initiatedBy: actorId,
      },
      approvalRepo,
      transaction,
    )
    if (outcome.status === 'approved') await letter.update({ status: 'approved' }, { transaction })
  }
  return letter
}

/* ------------------------------- letter requests ------------------------------- */

const letterIncludes = (letterType: TLetterType, search?: string): never[] => {
  const like = search ? { [Op.like]: `%${search}%` } : null
  const includes: unknown[] = [{ model: letterData.template, as: 'template', attributes: ['id', 'name'] }]
  if (letterType === 'offer_letter') {
    includes.push({
      model: letterData.onboardingApplicant,
      as: 'applicant',
      attributes: ['id', 'title', 'first_name', 'last_name', 'email', 'organization_id', 'designation_id', 'job_role_id'],
      include: [
        { model: letterData.designation, as: 'designation', attributes: ['id', 'name'] },
        { model: letterData.mJobRoles, as: 'job_role', attributes: ['id', 'name'] },
      ],
      required: true,
      where: {
        ...organizationCondition(),
        ...(like ? { [Op.and]: [{ [Op.or]: [{ first_name: like }, { last_name: like }, { email: like }] }] } : {}),
      },
    })
  } else {
    includes.push({
      model: letterData.employee,
      as: 'employee',
      attributes: ['id', 'code', 'employee_name', 'emp_designation_id', 'emp_department_id'],
      include: [designationInclude, departmentInclude],
      required: true,
      ...(like ? { where: { [Op.or]: [{ employee_name: like }, { code: like }] } } : {}),
    })
  }
  return includes as never[]
}

const applicantName = (a?: OnboardingApplicant | null) => (a ? [a.first_name, a.last_name].filter(Boolean).join(' ') : '')

export const letterRequestListUseCase = async (query: TPaging & { letter_type: TLetterType; status?: string }, actorId: number, transaction: Transaction) => {
  const { rows, count } = await letterData.hrGeneratedLetter.findAndCountAll({
    where: { letter_type: query.letter_type, ...(query.status ? { status: query.status } : {}) },
    include: letterIncludes(query.letter_type, query.search),
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  const approvals = await approvalRepo.getCurrentForEntities(LETTER_ENTITY, rows.map((r) => r.id), transaction)
  const approvalOf = new Map(approvals.map((a) => [a.entity_id, a]))
  return {
    count,
    rows: rows.map((r) => {
      const approval = approvalOf.get(r.id)
      const status = describeApprovalStatus(approval)
      const step = approval?.status === 'pending' ? approval.approval_request_steps?.find((s) => s.step_order === approval.current_step_order) : undefined
      return {
        id: r.id,
        code: r.code,
        letter_type: r.letter_type,
        status: r.status,
        status_text: status.status_text,
        delivery_mode: r.delivery_mode,
        applicant: r.applicant
          ? { id: r.applicant.id, full_name: applicantName(r.applicant), email: r.applicant.email, position: r.applicant.designation?.name ?? r.applicant.job_role?.name ?? null }
          : null,
        employee: employeeRef(r.employee),
        template: r.template ? { id: r.template.id, name: r.template.name } : null,
        current_approver: status.current_approver,
        sent_at: r.sent_at,
        expires_on: r.expires_on,
        created_at: r.get('created_at'),
        // the requester / maker cannot decide; a step without an approver is open to its candidates
        can_decide: r.status === 'pending_approval' && approval?.requester_id !== actorId && (!step?.approver_id || step.approver_id === actorId),
      }
    }),
  }
}

const findLetter = async (id: number, transaction: Transaction) => {
  const letter = await letterData.hrGeneratedLetter.findOne({ where: { id, letter_type: { [Op.in]: LETTER_TYPES } }, transaction })
  if (!letter) throw notFoundError('Letter', id)
  // an offer letter is in scope through its applicant's organization
  if (letter.applicant_id) {
    const applicant = await letterData.onboardingApplicant.findOne({ where: { id: letter.applicant_id, ...organizationCondition() }, attributes: ['id'], transaction })
    if (!applicant) throw notFoundError('Letter', id)
  }
  return letter
}

export const letterRequestDecisionUseCase = async (
  id: number,
  input: { decision: 'approve' | 'decline'; comment?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const letter = await findLetter(id, transaction)
  if (letter.status !== 'pending_approval') throw badRequestError('Only a letter waiting for approval can be approved or declined')
  const approval = await approvalRepo.getCurrent(LETTER_ENTITY, id, transaction)
  let status: HrGeneratedLetter['status']
  if (approval?.status === 'pending') {
    const entity = { entityType: LETTER_ENTITY, entityId: id, actorId, comment: input.comment }
    const outcome = input.decision === 'approve' ? await approveStep(entity, approvalRepo, transaction) : await declineStep(entity, approvalRepo, transaction)
    status = outcome.status === 'approved' ? 'approved' : outcome.status === 'declined' ? 'rejected' : 'pending_approval'
  } else {
    if (input.decision === 'decline' && !input.comment?.trim()) throw badRequestError('Give a reason for declining the letter')
    status = input.decision === 'approve' ? 'approved' : 'rejected'
  }
  await letter.update({ status, updated_by: actorId }, { transaction })
  if (status === 'rejected' && letter.applicant_id) {
    await letterData.onboardingApplicant.update({ offer_status: 'not_sent', updated_by: actorId }, { where: { id: letter.applicant_id }, transaction })
  }
  return { id, status }
}

export const letterRequestCancelUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const letter = await findLetter(id, transaction)
  if (!['draft', 'pending_approval', 'approved'].includes(letter.status)) throw conflictError('Only a letter not sent yet can be cancelled')
  await cancelApproval({ entityType: LETTER_ENTITY, entityId: id, actorId }, approvalRepo, transaction)
  await letter.update({ status: 'cancelled', updated_by: actorId }, { transaction })
  return { id, status: 'cancelled' }
}

const MARGIN_PADDING: Record<string, string> = { narrow: '24px', normal: '48px', wide: '72px' }

/** the printable letter: content on the letterhead / watermark of its template */
export const letterDocument = (content: string, template: HrLetterTemplate | null, title: string) => {
  const padding = MARGIN_PADDING[template?.page_margin ?? 'normal'] ?? '48px'
  const image = fileUrl(template?.background_image)
  const background = image
    ? template?.background_image_usage === 'watermark'
      ? `background: url('${image}') center center / 60% no-repeat;`
      : `background: url('${image}') top center / 100% auto no-repeat;`
    : ''
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><style>
body{margin:0;background:#f0f0f0;font-family:Rubik,Helvetica,Arial,sans-serif;font-size:14px;color:#222}
.letter{max-width:800px;min-height:1040px;margin:0 auto;padding:${padding};box-sizing:border-box;background-color:#fff;${background}}
${template?.background_image_usage === 'letterhead' && image ? '.letter{padding-top:160px}' : ''}
@media print{body{background:#fff}.letter{margin:0;max-width:none}}
</style></head><body><div class="letter">${content}</div></body></html>`
}

export const letterPreviewUseCase = async (id: number, transaction: Transaction) => {
  const letter = await findLetter(id, transaction)
  const template = await letterData.hrLetterTemplate.findOne({ where: { template_id: letter.template_id }, transaction })
  return letterDocument(letter.content ?? '', template, `${LABEL[letter.letter_type as TLetterType]} ${letter.code ?? ''}`)
}

/** Sends an approved letter by e-mail, or marks it as handed over (manual); an offer then waits for the applicant */
export const letterSendUseCase = async (id: number, deliveryMode: 'email' | 'manual', actorId: number, transaction: Transaction) => {
  const letter = await findLetter(id, transaction)
  if (!['approved', 'sent'].includes(letter.status)) throw badRequestError('Only an approved letter can be sent')
  const template = await letterData.hrLetterTemplate.findOne({ where: { template_id: letter.template_id }, include: [{ model: letterData.template, as: 'template', attributes: ['id', 'name'] }], transaction })
  const letterType = letter.letter_type as TLetterType
  if (deliveryMode === 'email') {
    let email: string | null = null
    if (letter.applicant_id) email = (await letterData.onboardingApplicant.findByPk(letter.applicant_id, { attributes: ['email'], transaction }))?.email ?? null
    else if (letter.employee_id) {
      const e = await letterData.employee.findByPk(letter.employee_id, { attributes: ['emp_comm_business_email', 'emp_comm_personal_email'], transaction })
      email = e?.emp_comm_business_email || e?.emp_comm_personal_email || null
    }
    if (!email) throw badRequestError('There is no e-mail address to send this letter to')
    const welcome = template?.welcome_message ? `<p>${template.welcome_message}</p><hr/>` : ''
    await sendReminderMail([email], LABEL[letterType], welcome + letterDocument(letter.content ?? '', template, LABEL[letterType]))
  }
  const expiresOn = letterType === 'offer_letter' && template?.expiry_days ? dayjs().add(template.expiry_days, 'day').format('YYYY-MM-DD') : letter.expires_on
  await letter.update({ status: 'sent', delivery_mode: deliveryMode, sent_at: new Date(), expires_on: expiresOn ?? null, updated_by: actorId }, { transaction })
  if (letter.applicant_id) {
    await letterData.onboardingApplicant.update({ offer_status: 'pending', updated_by: actorId }, { where: { id: letter.applicant_id, offer_status: { [Op.in]: ['not_sent', 'pending', 'expired'] } }, transaction })
  }
  return { id, status: 'sent' as const, expires_on: expiresOn ?? null }
}

/** Offers past their expiry date (sent, no answer) become expired, with the applicant's offer status */
export const expireOfferLettersUseCase = async (transaction: Transaction) => {
  const expired = await letterData.hrGeneratedLetter.findAll({
    where: { letter_type: 'offer_letter', status: 'sent', expires_on: { [Op.lt]: today() } } as WhereOptions,
    attributes: ['id', 'applicant_id'],
    transaction,
  })
  if (!expired.length) return { expired: 0 }
  await letterData.hrGeneratedLetter.update({ status: 'expired' }, { where: { id: { [Op.in]: expired.map((l) => l.id) } }, transaction })
  const applicantIds = expired.map((l) => l.applicant_id).filter((v): v is number => Boolean(v))
  if (applicantIds.length) await letterData.onboardingApplicant.update({ offer_status: 'expired' }, { where: { id: { [Op.in]: applicantIds }, offer_status: 'pending' }, transaction })
  return { expired: expired.length }
}

/** the applicant's answer recorded on the offer letter that was sent */
export const recordOfferAnswer = async (applicantId: number, answer: 'accepted' | 'rejected', actorId: number, transaction: Transaction) => {
  await letterData.hrGeneratedLetter.update(
    { status: answer, responded_at: new Date(), updated_by: actorId },
    { where: { applicant_id: applicantId, letter_type: 'offer_letter', status: { [Op.in]: ['sent', 'expired'] } }, transaction },
  )
}

/* ------------------------- B103 generated letters register ------------------------- */

const REGISTER_LABELS: Record<string, string> = {
  certificate_of_service: 'Certificate of service',
  offer_letter: 'Offer letter',
  confirmation_letter: 'Confirmation letter',
  promotion_letter: 'Promotion letter',
  loan_offer_letter: 'Loan offer letter',
  appointment_letter: 'Appointment letter',
  salary_review_letter: 'Salary review letter',
  training_certificate: 'Training certificate',
  other: 'Other',
}

export const letterRegisterTypesUseCase = () => Object.entries(REGISTER_LABELS).map(([value, label]) => ({ value, label }))

/** Applicants whose letters the logged-in admin may see (organization scope); letters of employees are scoped by the employee */
const scopedApplicantIds = async (transaction: Transaction) =>
  (await letterData.onboardingApplicant.findAll({ where: organizationCondition(), attributes: ['id'], raw: true, transaction })).map((a) => a.id)

/** One register of every generated letter (offer, confirmation, certificate of service, promotion, ...) with filters */
export const letterRegisterListUseCase = async (
  query: TPaging & { letter_type?: string; status?: string; employee_id?: number; from?: string; to?: string },
  transaction: Transaction,
) => {
  const like = query.search ? { [Op.like]: `%${query.search}%` } : null
  const applicantIds = await scopedApplicantIds(transaction)
  const where: WhereOptions[] = [{ [Op.or]: [{ applicant_id: null }, { applicant_id: { [Op.in]: applicantIds.length ? applicantIds : [0] } }] }]
  if (query.letter_type) where.push({ letter_type: query.letter_type })
  if (query.status) where.push({ status: query.status })
  if (query.employee_id) where.push({ employee_id: query.employee_id })
  if (query.from) where.push({ created_at: { [Op.gte]: dayjs(query.from).startOf('day').toDate() } })
  if (query.to) where.push({ created_at: { [Op.lte]: dayjs(query.to).endOf('day').toDate() } })
  if (like) {
    where.push({
      [Op.or]: [
        { code: like },
        { '$employee.employee_name$': like },
        { '$employee.code$': like },
        { '$applicant.first_name$': like },
        { '$applicant.last_name$': like },
      ],
    })
  }
  const { rows, count } = await letterData.hrGeneratedLetter.findAndCountAll({
    where: { [Op.and]: where },
    include: [
      { model: letterData.template, as: 'template', attributes: ['id', 'name'] },
      { model: letterData.employee, as: 'employee', attributes: ['id', 'code', 'employee_name', 'emp_designation_id', 'emp_department_id'], required: false },
      { model: letterData.onboardingApplicant, as: 'applicant', attributes: ['id', 'title', 'first_name', 'last_name', 'email'], required: false },
    ],
    attributes: { exclude: ['content'] },
    order: [['id', 'DESC']],
    distinct: true,
    subQuery: false,
    ...pageOf(query),
    transaction,
  })
  return {
    count,
    rows: rows.map((r) => ({
      id: r.id,
      code: r.code,
      letter_type: r.letter_type,
      letter_type_label: REGISTER_LABELS[r.letter_type] ?? r.letter_type,
      status: r.status,
      delivery_mode: r.delivery_mode,
      employee: employeeRef(r.employee),
      applicant: r.applicant ? { id: r.applicant.id, full_name: applicantName(r.applicant), email: r.applicant.email } : null,
      template: r.template ? { id: r.template.id, name: r.template.name } : null,
      sent_at: r.sent_at,
      created_at: r.get('created_at'),
    })),
  }
}

/** The letter as a printable page, whatever its type */
export const letterRegisterPreviewUseCase = async (id: number, transaction: Transaction) => {
  const letter = await letterData.hrGeneratedLetter.findByPk(id, { transaction })
  if (!letter) throw notFoundError('Letter', id)
  if (letter.applicant_id) {
    const applicant = await letterData.onboardingApplicant.findOne({ where: { id: letter.applicant_id, ...organizationCondition() }, attributes: ['id'], transaction })
    if (!applicant) throw notFoundError('Letter', id)
  }
  const template = await letterData.hrLetterTemplate.findOne({ where: { template_id: letter.template_id }, transaction })
  return letterDocument(letter.content ?? '', template, `${REGISTER_LABELS[letter.letter_type] ?? 'Letter'} ${letter.code ?? ''}`)
}

/**
 * Letter generation service: one entry point for the letters HR can generate from a template.
 * offer_letter needs an applicant, confirmation_letter needs an employee (and a confirmation letter template).
 */
export const letterGenerateUseCase = async (
  input: { letter_type: string; applicant_id?: number | null; employee_id?: number | null; template_id?: number | null },
  actorId: number,
  transaction: Transaction,
) => {
  if (input.letter_type === 'offer_letter') {
    if (!input.applicant_id) throw badRequestError('Choose the applicant for the offer letter')
    return generateOfferLetter(input.applicant_id, actorId, transaction, input.template_id ?? null)
  }
  if (input.letter_type === 'confirmation_letter') {
    if (!input.employee_id) throw badRequestError('Choose the employee for the confirmation letter')
    const employee = await letterData.employee.findByPk(input.employee_id, { attributes: ['id', 'emp_doc_sponsor_id'], transaction })
    if (!employee) throw notFoundError('Employee', input.employee_id)
    const template = input.template_id
      ? await findLetterTemplate(input.template_id, 'confirmation_letter', transaction)
      : await activeLetterTemplate('confirmation_letter', employee.emp_doc_sponsor_id ?? null, transaction)
    if (!template) throw badRequestError('There is no active confirmation letter template')
    return generateConfirmationLetter(input.employee_id, template.template_id, null, actorId, transaction)
  }
  throw badRequestError('Only offer letters and confirmation letters can be generated here; other letters are made by their own module')
}
