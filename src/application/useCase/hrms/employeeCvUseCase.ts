import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsEmployeesEmployeeIdEducationBody,
  PostApiV1HrmsEmployeesEmployeeIdExperienceBody,
  PutApiV1HrmsEmployeesEmployeeIdEducationIdBody,
  PutApiV1HrmsEmployeesEmployeeIdExperienceIdBody,
} from '@/domain/types/models/api.schemas'
import {
  mySqlEmployeeEducationRepoPort,
  mySqlEmployeeExperienceRepoPort,
} from '@/application/port/mysql/hrms/mySqlEmployeeRecordRepoPort'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { mySqlEmployeeDocumentRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentRepoPort'
import { mySqlEmployeeCvDataRepository as employeeCvData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeCvDataRepository'
import {
  badRequestError,
  ensureAttachmentOfEmployee,
  ensureDateRange,
  ensureEmployeeExists,
  notFoundError,
  pickDefined,
} from './employeeCommon'

type ProfileRepo = Pick<mySqlEmployeeProfileRepoPort<Transaction>, 'getEmployee'>
type DocumentRepo = Pick<mySqlEmployeeDocumentRepoPort<Transaction>, 'getSingle'>

export const proofInclude = [
  { model: employeeCvData.assignEmployeeAttachment, as: 'attachment', attributes: ['id', 'path', 'file_name', 'verification_status'] },
]

/* -------------------------------------------------------------------------- */
/*                                  EDUCATION                                 */
/* -------------------------------------------------------------------------- */

const EDUCATION_FIELDS: (keyof PutApiV1HrmsEmployeesEmployeeIdEducationIdBody)[] = [
  'school',
  'course',
  'degree',
  'grade',
  'start_date',
  'end_date',
  'comment',
  'attachment_id',
]

export const employeeEducationListUseCase = async (
  employeeId: number,
  educationRepo: Pick<mySqlEmployeeEducationRepoPort<Transaction>, 'listByEmployee'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  return educationRepo.listByEmployee(employeeId, {}, transaction, proofInclude)
}

export const getEmployeeEducationUseCase = async (
  employeeId: number,
  id: number,
  educationRepo: Pick<mySqlEmployeeEducationRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const row = await educationRepo.getSingle(employeeId, id, transaction, proofInclude)
  if (!row) throw notFoundError('Employee education', id)
  return row
}

export const employeeEducationCreateUseCase = async (
  employeeId: number,
  input: PostApiV1HrmsEmployeesEmployeeIdEducationBody,
  educationRepo: Pick<mySqlEmployeeEducationRepoPort<Transaction>, 'create'>,
  profileRepo: ProfileRepo,
  documentRepo: DocumentRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  ensureDateRange(input.start_date, input.end_date)
  await ensureAttachmentOfEmployee(employeeId, input.attachment_id, documentRepo, transaction)
  const row = await educationRepo.create(
    { ...pickDefined(input, EDUCATION_FIELDS), employee_id: employeeId, created_by: input.created_by },
    transaction,
  )
  return { success: true, id: row.id }
}

export const employeeEducationEditUseCase = async (
  employeeId: number,
  id: number,
  input: PutApiV1HrmsEmployeesEmployeeIdEducationIdBody,
  educationRepo: Pick<mySqlEmployeeEducationRepoPort<Transaction>, 'getSingle' | 'edit'>,
  documentRepo: DocumentRepo,
  transaction: Transaction,
) => {
  const row = await educationRepo.getSingle(employeeId, id, transaction)
  if (!row) throw notFoundError('Employee education', id)
  ensureDateRange(input.start_date ?? row.start_date, input.end_date ?? row.end_date)
  await ensureAttachmentOfEmployee(employeeId, input.attachment_id, documentRepo, transaction)
  await educationRepo.edit(
    employeeId,
    id,
    { ...pickDefined(input, EDUCATION_FIELDS), updated_by: input.updated_by },
    transaction,
  )
  return { success: true }
}

export const employeeEducationDeleteUseCase = async (
  employeeId: number,
  id: number,
  updatedBy: number | undefined,
  educationRepo: Pick<mySqlEmployeeEducationRepoPort<Transaction>, 'getSingle' | 'softDelete'>,
  transaction: Transaction,
) => {
  const row = await educationRepo.getSingle(employeeId, id, transaction)
  if (!row) throw notFoundError('Employee education', id)
  await educationRepo.softDelete(employeeId, id, updatedBy, transaction)
  return { success: true }
}

/* -------------------------------------------------------------------------- */
/*                                 EXPERIENCE                                 */
/* -------------------------------------------------------------------------- */

const EXPERIENCE_FIELDS: (keyof PutApiV1HrmsEmployeesEmployeeIdExperienceIdBody)[] = [
  'employer',
  'position',
  'employer_address',
  'is_current',
  'start_date',
  'end_date',
  'employer_phone',
  'employer_email',
  'reason_for_leaving',
]

/** Current job: no end date. Past job: end date required and not before the start date. */
const normaliseExperienceDates = (
  isCurrent: number,
  startDate: string | undefined,
  endDate: string | null | undefined,
) => {
  if (isCurrent === 1) return null
  if (!endDate) throw badRequestError('End date is required when this is not the current job')
  ensureDateRange(startDate, endDate)
  return endDate
}

export const employeeExperienceListUseCase = async (
  employeeId: number,
  experienceRepo: Pick<mySqlEmployeeExperienceRepoPort<Transaction>, 'listByEmployee'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  return experienceRepo.listByEmployee(employeeId, {}, transaction)
}

export const getEmployeeExperienceUseCase = async (
  employeeId: number,
  id: number,
  experienceRepo: Pick<mySqlEmployeeExperienceRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const row = await experienceRepo.getSingle(employeeId, id, transaction)
  if (!row) throw notFoundError('Employee experience', id)
  return row
}

export const employeeExperienceCreateUseCase = async (
  employeeId: number,
  input: PostApiV1HrmsEmployeesEmployeeIdExperienceBody,
  experienceRepo: Pick<mySqlEmployeeExperienceRepoPort<Transaction>, 'create'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  const isCurrent = input.is_current ?? 0
  const endDate = normaliseExperienceDates(isCurrent, input.start_date, input.end_date)
  const row = await experienceRepo.create(
    {
      ...pickDefined(input, EXPERIENCE_FIELDS),
      is_current: isCurrent,
      end_date: endDate,
      employee_id: employeeId,
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: row.id }
}

export const employeeExperienceEditUseCase = async (
  employeeId: number,
  id: number,
  input: PutApiV1HrmsEmployeesEmployeeIdExperienceIdBody,
  experienceRepo: Pick<mySqlEmployeeExperienceRepoPort<Transaction>, 'getSingle' | 'edit'>,
  transaction: Transaction,
) => {
  const row = await experienceRepo.getSingle(employeeId, id, transaction)
  if (!row) throw notFoundError('Employee experience', id)

  const isCurrent = input.is_current ?? row.is_current
  const endDate = normaliseExperienceDates(
    isCurrent,
    input.start_date ?? row.start_date,
    input.end_date !== undefined ? input.end_date : row.end_date,
  )
  await experienceRepo.edit(
    employeeId,
    id,
    { ...pickDefined(input, EXPERIENCE_FIELDS), is_current: isCurrent, end_date: endDate, updated_by: input.updated_by },
    transaction,
  )
  return { success: true }
}

export const employeeExperienceDeleteUseCase = async (
  employeeId: number,
  id: number,
  updatedBy: number | undefined,
  experienceRepo: Pick<mySqlEmployeeExperienceRepoPort<Transaction>, 'getSingle' | 'softDelete'>,
  transaction: Transaction,
) => {
  const row = await experienceRepo.getSingle(employeeId, id, transaction)
  if (!row) throw notFoundError('Employee experience', id)
  await experienceRepo.softDelete(employeeId, id, updatedBy, transaction)
  return { success: true }
}
