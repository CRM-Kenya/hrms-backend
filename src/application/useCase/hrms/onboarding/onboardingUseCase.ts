import { Op, Sequelize, Transaction } from 'sequelize'
import dayjs from 'dayjs'
import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import type { OnboardingApplicant } from '@/infrastructure/orm/sqlize/models/OnboardingApplicant'
import type { OnboardingBatch } from '@/infrastructure/orm/sqlize/models/OnboardingBatch'
import { mySqlOnboardingDataRepository as onboardingData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlOnboardingDataRepository'
import type { OnboardingTemplate } from '@/infrastructure/orm/sqlize/models/OnboardingTemplate'
import { TBulkUploadColumn, TBulkUploadFile, TBulkUploadRow } from '@/application/services/bulkUpload/bulkUploadTypes'
import { BulkUploadRowError, buildBulkUploadTemplateCsv, bulkCell, parseBulkUploadFile, processBulkUpload } from '@/application/services/bulkUpload/bulkUploadService'
import { badRequestError, conflictError, notFoundError } from '../employeeCommon'
import { generateOfferLetter, recordOfferAnswer } from './letterUseCase'
import {
  EMPLOYEE_REF_ATTRIBUTES,
  employeeRef,
  pageOf,
  ref,
  TPaging,
  today,
} from './onboardingCommon'

/* ---------------------------------- applicants --------------------------------- */

export type TOfferStatus = 'not_sent' | 'pending' | 'accepted' | 'rejected' | 'expired'

export type TApplicantInput = {
  organization_id?: number | null
  title?: string | null
  first_name: string
  last_name: string
  email: string
  address?: string | null
  country_id?: number | null
  state_id?: number | null
  city_id?: number | null
  region?: string | null
  national_id?: string | null
  postal_address?: string | null
  office_id?: number | null
  job_role_id?: number | null
  reporting_line_id?: number | null
  designation_id?: number | null
  department_id?: number | null
  phone_number?: string | null
  gender?: 'male' | 'female' | 'other' | null
  date_of_birth?: string | null
  resumption_date?: string | null
  employment_status?: string | null
  basic_monthly_amount?: number | null
  annual_leave_days?: number | null
  resignation_notice_period?: number | null
  in_lieu_of_notice_amount?: number | null
  send_offer_letter?: boolean
}

const APPLICANT_FIELDS = [
  'title',
  'first_name',
  'last_name',
  'email',
  'address',
  'country_id',
  'state_id',
  'city_id',
  'region',
  'national_id',
  'postal_address',
  'office_id',
  'job_role_id',
  'reporting_line_id',
  'designation_id',
  'department_id',
  'phone_number',
  'gender',
  'date_of_birth',
  'resumption_date',
  'employment_status',
  'basic_monthly_amount',
  'annual_leave_days',
  'resignation_notice_period',
  'in_lieu_of_notice_amount',
] as const

// no nested includes: two employee joins with the same nested aliases clash in one query
const employeeRefInclude = (as: string) => ({ model: onboardingData.employee, as, attributes: EMPLOYEE_REF_ATTRIBUTES })

const applicantIncludes = () => [
  { model: onboardingData.mCountries, as: 'country', attributes: ['id', 'name'] },
  { model: onboardingData.mState, as: 'state', attributes: ['id', 'name'] },
  { model: onboardingData.mCity, as: 'city', attributes: ['id', 'name'] },
  { model: onboardingData.mOffices, as: 'office', attributes: ['id', 'name'] },
  { model: onboardingData.mJobRoles, as: 'job_role', attributes: ['id', 'name'] },
  { model: onboardingData.department, as: 'department', attributes: ['id', 'name'] },
  { model: onboardingData.designation, as: 'designation', attributes: ['id', 'name'] },
  employeeRefInclude('reporting_line'),
  employeeRefInclude('buddy_employee'),
  {
    model: onboardingData.onboardingBatchApplicant,
    as: 'onboarding_batch_applicants',
    attributes: ['id', 'batch_id', 'status'],
    include: [{ model: onboardingData.onboardingBatch, as: 'batch', attributes: ['id', 'title'] }],
  },
]

const fullNameOf = (a: OnboardingApplicant) => [a.first_name, a.last_name].filter(Boolean).join(' ')

const applicantOut = (a: OnboardingApplicant) => {
  const membership = a.onboarding_batch_applicants?.[0]
  return {
    ...Object.fromEntries(APPLICANT_FIELDS.map((key) => [key, a.get(key)])),
    id: a.id,
    organization_id: a.organization_id ?? null,
    full_name: fullNameOf(a),
    position: a.designation?.name ?? a.job_role?.name ?? null,
    country: ref(a.country),
    state: ref(a.state),
    city: ref(a.city),
    office: ref(a.office),
    job_role: ref(a.job_role),
    department: ref(a.department),
    designation: ref(a.designation),
    reporting_line: employeeRef(a.reporting_line),
    buddy_employee: employeeRef(a.buddy_employee),
    batch: membership?.batch ? { id: membership.batch.id, title: membership.batch.title } : null,
    basic_monthly_amount: a.basic_monthly_amount === null || a.basic_monthly_amount === undefined ? null : Number(a.basic_monthly_amount),
    annual_leave_days: a.annual_leave_days === null || a.annual_leave_days === undefined ? null : Number(a.annual_leave_days),
    in_lieu_of_notice_amount: a.in_lieu_of_notice_amount === null || a.in_lieu_of_notice_amount === undefined ? null : Number(a.in_lieu_of_notice_amount),
    offer_status: a.offer_status,
    progress_percent: a.progress_percent,
    send_offer_letter: a.send_offer_letter,
    source: a.source,
    employee_id: a.employee_id ?? null,
    created_at: a.get('created_at'),
  }
}

const batchApplicantsTable = () => {
  const table = onboardingData.onboardingBatchApplicant.getTableName() as string | { tableName: string; schema?: string }
  return typeof table === 'string' ? `\`${table}\`` : `${table.schema ? `\`${table.schema}\`.` : ''}\`${table.tableName}\``
}

export const applicantListUseCase = async (
  query: TPaging & { batch_id?: number; offer_status?: TOfferStatus; unbatched?: boolean },
  transaction: Transaction,
) => {
  const like = query.search ? { [Op.like]: `%${query.search}%` } : null
  const where: Record<string | symbol, unknown> = { is_active: 1 }
  if (query.offer_status) where.offer_status = query.offer_status
  const and: unknown[] = []
  if (like) and.push({ [Op.or]: [{ first_name: like }, { last_name: like }, { email: like }, { phone_number: like }] })
  if (query.batch_id) and.push(Sequelize.literal(`\`OnboardingApplicant\`.\`id\` IN (SELECT applicant_id FROM ${batchApplicantsTable()} WHERE batch_id = ${Number(query.batch_id)})`))
  if (query.unbatched) and.push(Sequelize.literal(`\`OnboardingApplicant\`.\`id\` NOT IN (SELECT applicant_id FROM ${batchApplicantsTable()})`))
  if (and.length) where[Op.and] = and
  const { rows, count } = await onboardingData.onboardingApplicant.findAndCountAll({
    where,
    include: applicantIncludes(),
    order: [['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  return { count, rows: rows.map(applicantOut) }
}

const findApplicant = async (id: number, transaction: Transaction) => {
  const applicant = await onboardingData.onboardingApplicant.findOne({ where: { id, is_active: 1 }, include: applicantIncludes(), transaction })
  if (!applicant) throw notFoundError('Applicant', id)
  return applicant
}

export const applicantGetUseCase = async (id: number, transaction: Transaction) => applicantOut(await findApplicant(id, transaction))

export const applicantStatsUseCase = async (transaction: Transaction) => {
  const count = (where: Record<string, unknown>, batchStatus?: 'ongoing' | 'completed' | 'any') =>
    onboardingData.onboardingApplicant.count({
      where: { is_active: 1, ...where },
      ...(batchStatus
        ? { include: [{ model: onboardingData.onboardingBatchApplicant, as: 'onboarding_batch_applicants', required: true, attributes: [], ...(batchStatus !== 'any' ? { where: { status: batchStatus } } : {}) }], distinct: true, col: 'id' }
        : {}),
      transaction,
    })
  const [accepted, rejected, total, ongoing, completed] = await Promise.all([
    count({ offer_status: 'accepted' }),
    count({ offer_status: 'rejected' }),
    count({}, 'any'),
    count({}, 'ongoing'),
    count({}, 'completed'),
  ])
  return { accepted_offers: accepted, rejected_offers: rejected, total_onboarding: total, ongoing_onboarding: ongoing, completed_onboarding: completed }
}

const ensureEmailFree = async (email: string, transaction: Transaction, excludeId?: number) => {
  const other = await onboardingData.onboardingApplicant.findOne({
    where: { email, is_active: 1, ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}) },
    attributes: ['id'],
    transaction,
  })
  if (other) throw conflictError('An applicant with this e-mail address already exists')
}

const applicantValues = (input: Partial<TApplicantInput>) => {
  const values: Record<string, unknown> = {}
  for (const key of APPLICANT_FIELDS) {
    if (!(key in input)) continue
    const value = (input as Record<string, unknown>)[key]
    values[key] = typeof value === 'string' ? value.trim() || null : value ?? null
  }
  if (typeof values.email === 'string') values.email = values.email.toLowerCase()
  return values
}

export const applicantCreateUseCase = async (input: TApplicantInput, actorId: number, transaction: Transaction, source: 'manual' | 'bulk' = 'manual') => {
  const values = applicantValues(input)
  await ensureEmailFree(String(values.email), transaction)
  const applicant = await onboardingData.onboardingApplicant.create(
    {
      ...values,
      organization_id: chooseOrganization(input.organization_id),
      send_offer_letter: input.send_offer_letter ? 1 : 0,
      offer_status: 'not_sent',
      progress_percent: 0,
      source,
      is_active: 1,
      created_by: actorId,
    } as never,
    { transaction },
  )
  if (input.send_offer_letter) await generateOfferLetter(applicant.id, actorId, transaction)
  return source === 'bulk' ? { id: applicant.id } : applicantGetUseCase(applicant.id, transaction)
}

export const applicantUpdateUseCase = async (id: number, input: TApplicantInput, actorId: number, transaction: Transaction) => {
  const applicant = await findApplicant(id, transaction)
  const values = applicantValues(input)
  if (values.email && values.email !== applicant.email) await ensureEmailFree(String(values.email), transaction, id)
  await applicant.update({ ...values, ...(input.send_offer_letter !== undefined ? { send_offer_letter: input.send_offer_letter ? 1 : 0 } : {}), updated_by: actorId }, { transaction })
  if (input.send_offer_letter && ['not_sent', 'expired'].includes(applicant.offer_status)) await generateOfferLetter(id, actorId, transaction)
  return applicantGetUseCase(id, transaction)
}

export const applicantDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const applicant = await findApplicant(id, transaction)
  if (applicant.employee_id) throw conflictError('This applicant is already an employee')
  await onboardingData.onboardingBatchApplicant.destroy({ where: { applicant_id: id }, transaction })
  await applicant.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { id }
}

export const applicantOfferStatusUseCase = async (id: number, offerStatus: TOfferStatus, actorId: number, transaction: Transaction) => {
  const applicant = await findApplicant(id, transaction)
  if (applicant.employee_id && offerStatus !== 'accepted') throw conflictError('This applicant is already an employee')
  await applicant.update({ offer_status: offerStatus, updated_by: actorId }, { transaction })
  if (offerStatus === 'accepted' || offerStatus === 'rejected') await recordOfferAnswer(id, offerStatus, actorId, transaction)
  return { id, offer_status: offerStatus }
}

export const applicantBuddyUseCase = async (id: number, buddyId: number | null, actorId: number, transaction: Transaction) => {
  const applicant = await findApplicant(id, transaction)
  if (buddyId) {
    const buddy = await onboardingData.employee.findOne({ where: { id: buddyId, is_active: 1 }, attributes: ['id'], transaction })
    if (!buddy) throw badRequestError('Choose an active employee as the buddy')
  }
  await applicant.update({ buddy_employee_id: buddyId, updated_by: actorId }, { transaction })
  return { id, buddy_employee_id: buddyId }
}

/**
 * An applicant who accepted the offer becomes an employee: the employee record is made from the applicant's details
 * (organization, department, pay grade, job role, office, line manager, salary, resumption date as the join date),
 * and, when the applicant is in an onboarding batch, the probation starts under the batch's confirmation policy.
 */
export const applicantConvertUseCase = async (
  id: number,
  input: { code: string; join_date?: string | null },
  actorId: number,
  transaction: Transaction,
) => {
  const applicant = await findApplicant(id, transaction)
  if (applicant.employee_id) throw conflictError('This applicant is already an employee')
  if (applicant.offer_status !== 'accepted') throw badRequestError('Only an applicant who accepted the offer can become an employee')
  const code = input.code.trim()
  if (!code) throw badRequestError('Enter the Staff ID')
  const taken = await onboardingData.employee.findOne({ where: { code }, attributes: ['id'], transaction, orgScopeOff: true } as never)
  if (taken) throw conflictError('This Staff ID is already used by another employee')
  const organizationId = applicant.organization_id ?? chooseOrganization(null)
  const joinDate = input.join_date || applicant.resumption_date || today()
  const employee = await onboardingData.employee.create(
    {
      code,
      employee_name: fullNameOf(applicant).slice(0, 50),
      title: applicant.title,
      emp_join_date: joinDate,
      emp_designation_id: applicant.designation_id,
      emp_department_id: applicant.department_id,
      job_role_id: applicant.job_role_id,
      office_id: applicant.office_id,
      emp_direct_supervisor_name_id: applicant.reporting_line_id,
      emp_per_gender: applicant.gender,
      emp_per_dob: applicant.date_of_birth,
      emp_comm_tel_number: applicant.phone_number,
      emp_comm_personal_email: applicant.email,
      emp_comm_home_address: applicant.address,
      national_id: applicant.national_id,
      emp_basic_salary: applicant.basic_monthly_amount,
      emp_doc_sponsor_id: organizationId,
      employment_status: 'unconfirmed',
      is_active: 1,
      created_by: actorId,
    } as never,
    { transaction },
  )
  await applicant.update({ employee_id: employee.id, progress_percent: 100, updated_by: actorId }, { transaction })

  // probation under the confirmation policy of the applicant's onboarding batch
  let confirmationId: number | null = null
  const membership = applicant.onboarding_batch_applicants?.[0]
  if (membership) {
    const batch = await onboardingData.onboardingBatch.findByPk(membership.batch_id, { transaction })
    const detail = batch ? await onboardingData.hrConfirmationPolicyDetail.findOne({ where: { policy_id: batch.confirmation_policy_id }, transaction }) : null
    if (batch && detail) {
      const confirmation = await onboardingData.employeeConfirmation.create(
        {
          employee_id: employee.id,
          policy_id: batch.confirmation_policy_id,
          batch_id: batch.id,
          probation_start_date: joinDate,
          due_date: dayjs(joinDate).add(detail.duration_months, 'month').format('YYYY-MM-DD'),
          status: 'on_probation',
          created_by: actorId,
        } as never,
        { transaction },
      )
      confirmationId = confirmation.id
    }
    await onboardingData.onboardingBatchApplicant.update({ status: 'completed' }, { where: { id: membership.id }, transaction })
  }
  return { id, employee_id: employee.id, confirmation_id: confirmationId }
}

/* ------------------------------ applicant bulk upload ----------------------------- */

const APPLICANT_COLUMNS = [
  { key: 'organization', header: 'Organization' },
  { key: 'title', header: 'Title' },
  { key: 'first_name', header: 'First Name', required: true },
  { key: 'last_name', header: 'Last Name', required: true, aliases: ['Surname'] },
  { key: 'email', header: 'Email', required: true, aliases: ['E-mail'] },
  { key: 'phone_number', header: 'Phone Number', aliases: ['Phone'] },
  { key: 'gender', header: 'Gender' },
  { key: 'date_of_birth', header: 'Date Of Birth (DD/MM/YYYY)', aliases: ['Date Of Birth', 'DOB'] },
  { key: 'national_id', header: 'National ID' },
  { key: 'address', header: 'Address' },
  { key: 'postal_address', header: 'Postal Address' },
  { key: 'department', header: 'Department' },
  { key: 'job_role', header: 'Job Role' },
  { key: 'pay_grade', header: 'Pay Grade', aliases: ['Designation'] },
  { key: 'office', header: 'Office Location', aliases: ['Office', 'Location'] },
  { key: 'reporting_line', header: 'Reporting Line (Staff ID)', aliases: ['Reporting Line', 'Line Manager'] },
  { key: 'resumption_date', header: 'Resumption Date (DD/MM/YYYY)', aliases: ['Resumption Date', 'Start Date'] },
  { key: 'employment_status', header: 'Employment Status' },
  { key: 'basic_monthly_amount', header: 'Basic Monthly Amount' },
  { key: 'annual_leave_days', header: 'Annual Leave Days' },
  { key: 'resignation_notice_period', header: 'Resignation Notice Period (days)', aliases: ['Resignation Notice Period'] },
  { key: 'in_lieu_of_notice_amount', header: 'In Lieu Of Notice Amount' },
] as const satisfies readonly TBulkUploadColumn[]
type TApplicantKey = (typeof APPLICANT_COLUMNS)[number]['key']

const DATE_FORMATS = ['DD/MM/YYYY', 'D/M/YYYY', 'DD-MM-YYYY', 'D-M-YYYY', 'YYYY-MM-DD']
const norm = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase()
const header = (key: TApplicantKey) => APPLICANT_COLUMNS.find((c) => c.key === key)!.header

export const applicantBulkTemplateUseCase = () => ({
  fileName: 'onboarding-applicants-template.csv',
  content: buildBulkUploadTemplateCsv(APPLICANT_COLUMNS as unknown as TBulkUploadColumn[]),
})

const nameMap = async <M extends { id: number; name: string }>(rows: Promise<M[]>) => new Map((await rows).map((r) => [norm(r.name), r]))

export const applicantBulkUploadUseCase = async (file: TBulkUploadFile | undefined, dryRun: boolean, actorId: number, transaction: Transaction) => {
  const rows = await parseBulkUploadFile(file, APPLICANT_COLUMNS as unknown as TBulkUploadColumn<TApplicantKey>[])
  const [departments, jobRoles, designations, offices, organizations] = await Promise.all([
    nameMap(onboardingData.department.findAll({ attributes: ['id', 'name'], transaction })),
    nameMap(onboardingData.mJobRoles.findAll({ attributes: ['id', 'name'], transaction })),
    nameMap(onboardingData.designation.findAll({ attributes: ['id', 'name'], transaction })),
    nameMap(onboardingData.mOffices.findAll({ attributes: ['id', 'name'], where: { is_active: 1 }, transaction })),
    nameMap(onboardingData.organization.findAll({ attributes: ['id', 'name'], transaction })),
  ])
  const codes = [...new Set(rows.map((r) => bulkCell.text(r.values.reporting_line, header('reporting_line'))).filter((v): v is string => Boolean(v)))]
  const managers = codes.length ? await onboardingData.employee.findAll({ where: { code: { [Op.in]: codes }, is_active: 1 }, attributes: ['id', 'code'], transaction, orgScopeOff: true } as never) : []
  const managerByCode = new Map(managers.map((m) => [norm(m.code ?? ''), m.id]))
  const emails = new Map<string, number[]>()
  rows.forEach((r) => {
    const email = bulkCell.text(r.values.email, header('email'))?.toLowerCase()
    if (email) emails.set(email, [...(emails.get(email) ?? []), r.rowNumber])
  })
  const existing = new Set(
    (await onboardingData.onboardingApplicant.findAll({ where: { email: { [Op.in]: [...emails.keys()] }, is_active: 1 }, attributes: ['email'], transaction })).map((a) => a.email.toLowerCase()),
  )

  const lookup = <V>(map: Map<string, V>, row: TBulkUploadRow<TApplicantKey>, key: TApplicantKey, label: string) => {
    const value = bulkCell.text(row.values[key], header(key))
    if (!value) return null
    const found = map.get(norm(value))
    if (!found) throw new BulkUploadRowError(`${label} "${value}" was not found`, header(key), value)
    return found
  }
  const num = (row: TBulkUploadRow<TApplicantKey>, key: TApplicantKey) => bulkCell.number(row.values[key], header(key))

  return processBulkUpload<TApplicantKey, TApplicantInput>({
    rows,
    dryRun,
    mapRow: (row) => {
      const email = bulkCell.text(row.values.email, header('email'), true)!.toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BulkUploadRowError('Enter a valid e-mail address', header('email'), email)
      const same = emails.get(email)!
      if (same.length > 1) throw new BulkUploadRowError(`E-mail is repeated in the file (rows ${same.join(', ')})`, header('email'), email)
      if (existing.has(email)) throw new BulkUploadRowError('An applicant with this e-mail address already exists', header('email'), email)
      const organization = lookup(organizations, row, 'organization', 'Organization')
      let organizationId: number | null
      try {
        organizationId = chooseOrganization(organization?.id ?? null)
      } catch {
        throw new BulkUploadRowError('Enter the organization of the applicant', header('organization'), null)
      }
      const managerCode = bulkCell.text(row.values.reporting_line, header('reporting_line'))
      const managerId = managerCode ? managerByCode.get(norm(managerCode)) : null
      if (managerCode && !managerId) throw new BulkUploadRowError(`Active employee with Staff ID "${managerCode}" was not found`, header('reporting_line'), managerCode)
      return {
        organization_id: organizationId,
        title: bulkCell.text(row.values.title, header('title')),
        first_name: bulkCell.text(row.values.first_name, header('first_name'), true)!.slice(0, 50),
        last_name: bulkCell.text(row.values.last_name, header('last_name'), true)!.slice(0, 50),
        email,
        phone_number: bulkCell.text(row.values.phone_number, header('phone_number')),
        gender: bulkCell.enum(row.values.gender, header('gender'), ['male', 'female', 'other'] as const),
        date_of_birth: bulkCell.date(row.values.date_of_birth, header('date_of_birth'), DATE_FORMATS),
        national_id: bulkCell.text(row.values.national_id, header('national_id')),
        address: bulkCell.text(row.values.address, header('address')),
        postal_address: bulkCell.text(row.values.postal_address, header('postal_address')),
        department_id: lookup(departments, row, 'department', 'Department')?.id ?? null,
        job_role_id: lookup(jobRoles, row, 'job_role', 'Job role')?.id ?? null,
        designation_id: lookup(designations, row, 'pay_grade', 'Pay grade')?.id ?? null,
        office_id: lookup(offices, row, 'office', 'Office')?.id ?? null,
        reporting_line_id: managerId ?? null,
        resumption_date: bulkCell.date(row.values.resumption_date, header('resumption_date'), DATE_FORMATS),
        employment_status: bulkCell.text(row.values.employment_status, header('employment_status')),
        basic_monthly_amount: num(row, 'basic_monthly_amount'),
        annual_leave_days: num(row, 'annual_leave_days'),
        resignation_notice_period: num(row, 'resignation_notice_period'),
        in_lieu_of_notice_amount: num(row, 'in_lieu_of_notice_amount'),
        send_offer_letter: false,
      }
    },
    persistRow: async ({ data }) => {
      await applicantCreateUseCase(data, actorId, transaction, 'bulk')
    },
  })
}

/* ------------------------------ onboarding templates ------------------------------ */

export type TTemplateActivityInput = { activity_name: string; description?: string | null; duration_days?: number | null }

type TTemplateActivityRow = { id: number; template_id: number; activity_name: string; description: string | null; duration_days: number | null; sequence_no: number }

const templateActivityOut = (a: TTemplateActivityRow) => ({
  id: a.id,
  activity_name: a.activity_name,
  description: a.description,
  duration_days: a.duration_days,
  sequence_no: a.sequence_no,
})

/** the induction pack (activities in order) of the given templates, grouped by template */
const templateActivitiesOf = async (templateIds: number[], transaction: Transaction) => {
  const grouped = new Map<number, ReturnType<typeof templateActivityOut>[]>()
  if (!templateIds.length) return grouped
  const rows = await onboardingData.onboardingTemplateActivity.findAll({
    where: { template_id: { [Op.in]: templateIds }, is_active: 1 },
    order: [['template_id', 'ASC'], ['sequence_no', 'ASC'], ['id', 'ASC']],
    transaction,
  })
  for (const row of rows) {
    const list = grouped.get(row.template_id) ?? []
    list.push(templateActivityOut(row))
    grouped.set(row.template_id, list)
  }
  return grouped
}

const onboardingTemplateOut = (t: OnboardingTemplate, activities: ReturnType<typeof templateActivityOut>[] = []) => ({
  id: t.id,
  organization_id: t.organization_id ?? null,
  name: t.name,
  welcome_message: t.welcome_message,
  days_to_full_account: t.days_to_full_account,
  activity_duration_days: t.activity_duration_days,
  is_active: t.is_active,
  created_at: t.get('created_at'),
  activities,
})

export const onboardingTemplateListUseCase = async (query: TPaging, transaction: Transaction) => {
  const { rows, count } = await onboardingData.onboardingTemplate.findAndCountAll({
    where: { is_active: { [Op.in]: [0, 1] }, ...(query.search ? { name: { [Op.like]: `%${query.search}%` } } : {}) },
    order: [['id', 'DESC']],
    ...pageOf(query),
    transaction,
  })
  const activities = await templateActivitiesOf(rows.map((r) => r.id), transaction)
  return { count, rows: rows.map((r) => onboardingTemplateOut(r, activities.get(r.id) ?? [])) }
}

export const onboardingTemplateActiveUseCase = async (transaction: Transaction) => {
  const rows = await onboardingData.onboardingTemplate.findAll({ where: { is_active: 1 }, order: [['name', 'ASC']], transaction })
  const activities = await templateActivitiesOf(rows.map((r) => r.id), transaction)
  return rows.map((r) => onboardingTemplateOut(r, activities.get(r.id) ?? []))
}

export type TOnboardingTemplateInput = {
  organization_id?: number | null
  name: string
  welcome_message?: string | null
  days_to_full_account?: number | null
  activity_duration_days?: number | null
  is_active?: number
  /** the induction pack: the whole list replaces the saved one (omit to keep it) */
  activities?: TTemplateActivityInput[]
}

const findOnboardingTemplate = async (id: number, transaction: Transaction) => {
  const row = await onboardingData.onboardingTemplate.findOne({ where: { id, is_active: { [Op.in]: [0, 1] } }, transaction })
  if (!row) throw notFoundError('Onboarding template', id)
  return row
}

export const onboardingTemplateSaveUseCase = async (id: number | null, input: TOnboardingTemplateInput, actorId: number, transaction: Transaction) => {
  const values = {
    name: input.name.trim(),
    welcome_message: input.welcome_message?.trim() || null,
    days_to_full_account: input.days_to_full_account ?? null,
    activity_duration_days: input.activity_duration_days ?? null,
    is_active: input.is_active ?? 1,
  }
  const same = await onboardingData.onboardingTemplate.findOne({ where: { name: values.name, is_active: { [Op.in]: [0, 1] }, ...(id ? { id: { [Op.ne]: id } } : {}) }, attributes: ['id'], transaction })
  if (same) throw conflictError('An onboarding template with this name already exists')
  let row: OnboardingTemplate
  if (id) {
    row = await findOnboardingTemplate(id, transaction)
    await row.update({ ...values, updated_by: actorId }, { transaction })
  } else {
    row = await onboardingData.onboardingTemplate.create({ ...values, organization_id: chooseOrganization(input.organization_id), created_by: actorId } as never, { transaction })
  }
  if (input.activities) {
    await onboardingData.onboardingTemplateActivity.destroy({ where: { template_id: row.id }, transaction })
    const activities = input.activities
      .map((a) => ({ activity_name: a.activity_name.trim(), description: a.description?.trim() || null, duration_days: a.duration_days ?? null }))
      .filter((a) => a.activity_name)
    if (activities.length) {
      await onboardingData.onboardingTemplateActivity.bulkCreate(
        activities.map((a, i) => ({ ...a, template_id: row.id, sequence_no: i + 1, is_active: 1, created_by: actorId })) as never,
        { transaction },
      )
    }
  }
  const saved = await templateActivitiesOf([row.id], transaction)
  return onboardingTemplateOut(row, saved.get(row.id) ?? [])
}

export const onboardingTemplateDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const row = await findOnboardingTemplate(id, transaction)
  const used = await onboardingData.onboardingBatch.count({ where: { onboarding_template_id: id, is_active: 1 }, transaction })
  if (used) throw conflictError('Onboarding batches use this template: change them first')
  await row.update({ is_active: 2, updated_by: actorId } as never, { transaction })
  return { id }
}

/* -------------------------------- onboarding batches ------------------------------- */

export type TBatchStatus = 'draft' | 'ongoing' | 'completed'

/** the status follows the dates: before the start draft, between the dates ongoing, after the end completed */
const batchStatusOf = (start: string, end: string): TBatchStatus => {
  const now = today()
  if (now < start) return 'draft'
  if (now > end) return 'completed'
  return 'ongoing'
}

const batchIncludes = () => [
  { model: onboardingData.hrPolicy, as: 'confirmation_policy', attributes: ['id', 'title'] },
  { model: onboardingData.onboardingTemplate, as: 'onboarding_template', attributes: ['id', 'name'] },
]

const batchOut = (b: OnboardingBatch, applicants?: OnboardingApplicant[]) => ({
  id: b.id,
  organization_id: b.organization_id ?? null,
  title: b.title,
  welcome_message: b.welcome_message,
  start_date: b.start_date,
  end_date: b.end_date,
  status: batchStatusOf(String(b.start_date), String(b.end_date)),
  confirmation_policy_id: b.confirmation_policy_id,
  onboarding_template_id: b.onboarding_template_id,
  confirmation_policy: b.confirmation_policy ? { id: b.confirmation_policy.id, title: b.confirmation_policy.title } : null,
  onboarding_template: b.onboarding_template ? { id: b.onboarding_template.id, name: b.onboarding_template.name } : null,
  applicants_count: Number(b.get('applicants_count') ?? applicants?.length ?? 0),
  ...(applicants ? { applicants: applicants.map((a) => ({ id: a.id, full_name: fullNameOf(a), position: a.designation?.name ?? a.job_role?.name ?? null })) } : {}),
  created_at: b.get('created_at'),
})

const statusWhere = (status?: string) => {
  const now = today()
  if (status === 'draft') return { start_date: { [Op.gt]: now } }
  if (status === 'completed') return { end_date: { [Op.lt]: now } }
  if (status === 'ongoing') return { start_date: { [Op.lte]: now }, end_date: { [Op.gte]: now } }
  return {}
}

export const batchListUseCase = async (query: TPaging & { status?: string }, transaction: Transaction) => {
  const { rows, count } = await onboardingData.onboardingBatch.findAndCountAll({
    where: { is_active: 1, ...statusWhere(query.status), ...(query.search ? { title: { [Op.like]: `%${query.search}%` } } : {}) },
    attributes: { include: [[Sequelize.literal(`(SELECT COUNT(*) FROM ${batchApplicantsTable()} ba WHERE ba.batch_id = \`OnboardingBatch\`.\`id\`)`), 'applicants_count']] },
    include: batchIncludes(),
    order: [['start_date', 'DESC'], ['id', 'DESC']],
    distinct: true,
    ...pageOf(query),
    transaction,
  })
  return { count, rows: rows.map((b) => batchOut(b)) }
}

const findBatch = async (id: number, transaction: Transaction) => {
  const batch = await onboardingData.onboardingBatch.findOne({ where: { id, is_active: 1 }, include: batchIncludes(), transaction })
  if (!batch) throw notFoundError('Onboarding batch', id)
  return batch
}

const batchApplicants = async (batchId: number, transaction: Transaction) => {
  const links = await onboardingData.onboardingBatchApplicant.findAll({ where: { batch_id: batchId }, attributes: ['applicant_id'], transaction })
  if (!links.length) return []
  return onboardingData.onboardingApplicant.findAll({
    where: { id: { [Op.in]: links.map((l) => l.applicant_id) }, is_active: 1 },
    include: [
      { model: onboardingData.designation, as: 'designation', attributes: ['id', 'name'] },
      { model: onboardingData.mJobRoles, as: 'job_role', attributes: ['id', 'name'] },
    ],
    order: [['first_name', 'ASC']],
    transaction,
  })
}

export const batchGetUseCase = async (id: number, transaction: Transaction) => {
  const batch = await findBatch(id, transaction)
  return batchOut(batch, await batchApplicants(id, transaction))
}

export type TBatchInput = {
  organization_id?: number | null
  title: string
  welcome_message: string
  start_date: string
  end_date: string
  confirmation_policy_id: number
  onboarding_template_id: number
}

export const batchSaveUseCase = async (id: number | null, input: TBatchInput, actorId: number, transaction: Transaction) => {
  if (input.end_date < input.start_date) throw badRequestError('The end date must be on or after the start date')
  const policy = await onboardingData.hrPolicy.findOne({ where: { id: input.confirmation_policy_id, policy_type: 'confirmation', is_active: 1 }, attributes: ['id'], transaction })
  if (!policy) throw badRequestError('Choose an active confirmation policy')
  const template = await onboardingData.onboardingTemplate.findOne({ where: { id: input.onboarding_template_id, is_active: 1 }, attributes: ['id'], transaction })
  if (!template) throw badRequestError('Choose an active onboarding template')
  const values = {
    title: input.title.trim(),
    welcome_message: input.welcome_message.trim(),
    start_date: input.start_date,
    end_date: input.end_date,
    confirmation_policy_id: input.confirmation_policy_id,
    onboarding_template_id: input.onboarding_template_id,
    status: batchStatusOf(input.start_date, input.end_date),
  }
  if (id) {
    const batch = await findBatch(id, transaction)
    await batch.update({ ...values, updated_by: actorId }, { transaction })
    return batchGetUseCase(id, transaction)
  }
  const batch = await onboardingData.onboardingBatch.create({ ...values, organization_id: chooseOrganization(input.organization_id), is_active: 1, created_by: actorId } as never, { transaction })
  return batchGetUseCase(batch.id, transaction)
}

export const batchDeleteUseCase = async (id: number, actorId: number, transaction: Transaction) => {
  const batch = await findBatch(id, transaction)
  const converted = await onboardingData.employeeConfirmation.count({ where: { batch_id: id }, transaction })
  if (converted) throw conflictError('Employees of this batch are already on probation: the batch cannot be removed')
  await onboardingData.onboardingBatchApplicant.destroy({ where: { batch_id: id }, transaction })
  await batch.update({ is_active: 0, updated_by: actorId }, { transaction })
  return { id }
}

/** the applicants of a batch (an applicant is in one batch at a time) */
export const batchApplicantsSetUseCase = async (id: number, applicantIds: number[], actorId: number, transaction: Transaction) => {
  const batch = await findBatch(id, transaction)
  const ids = [...new Set(applicantIds.map(Number))]
  if (ids.length) {
    const found = await onboardingData.onboardingApplicant.findAll({ where: { id: { [Op.in]: ids }, is_active: 1 }, attributes: ['id', 'first_name', 'last_name', 'organization_id'], transaction })
    if (found.length !== ids.length) throw badRequestError('Some of the applicants were not found')
    const otherOrg = found.find((a) => batch.organization_id && a.organization_id && a.organization_id !== batch.organization_id)
    if (otherOrg) throw badRequestError(`${fullNameOf(otherOrg)} belongs to another organization than the batch`)
    const elsewhere = await onboardingData.onboardingBatchApplicant.findAll({ where: { applicant_id: { [Op.in]: ids }, batch_id: { [Op.ne]: id } }, attributes: ['applicant_id'], transaction })
    if (elsewhere.length) {
      const names = found.filter((a) => elsewhere.some((e) => e.applicant_id === a.id)).map(fullNameOf)
      throw conflictError(`Already in another batch: ${names.join(', ')}`)
    }
  }
  const current = await onboardingData.onboardingBatchApplicant.findAll({ where: { batch_id: id }, attributes: ['id', 'applicant_id'], transaction })
  const keep = new Set(ids)
  const removed = current.filter((c) => !keep.has(c.applicant_id)).map((c) => c.id)
  if (removed.length) await onboardingData.onboardingBatchApplicant.destroy({ where: { id: { [Op.in]: removed } }, transaction })
  const have = new Set(current.map((c) => c.applicant_id))
  const added = ids.filter((applicantId) => !have.has(applicantId))
  if (added.length) await onboardingData.onboardingBatchApplicant.bulkCreate(added.map((applicantId) => ({ batch_id: id, applicant_id: applicantId, status: 'ongoing', created_by: actorId })) as never[], { transaction })
  return { id, applicant_ids: ids }
}
