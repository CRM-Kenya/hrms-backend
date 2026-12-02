import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsEmployeesEmployeeIdCertificationsBody,
  PutApiV1HrmsEmployeesEmployeeIdCertificationsIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlEmployeeCertificationRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeRecordRepoPort'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { mySqlEmployeeDocumentRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentRepoPort'
import { proofInclude } from './employeeCvUseCase'
import {
  ensureAttachmentOfEmployee,
  ensureDateRange,
  ensureEmployeeExists,
  notFoundError,
  pickDefined,
} from './employeeCommon'

type ProfileRepo = Pick<mySqlEmployeeProfileRepoPort<Transaction>, 'getEmployee'>
type DocumentRepo = Pick<mySqlEmployeeDocumentRepoPort<Transaction>, 'getSingle'>

const FIELDS: (keyof PutApiV1HrmsEmployeesEmployeeIdCertificationsIdBody)[] = [
  'institution',
  'course_name',
  'license_name',
  'issuing_body',
  'start_date',
  'end_date',
  'attachment_id',
]

export const employeeCertificationListUseCase = async (
  employeeId: number,
  certificationRepo: Pick<mySqlEmployeeCertificationRepoPort<Transaction>, 'listByEmployee'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  return certificationRepo.listByEmployee(employeeId, {}, transaction, proofInclude)
}

export const getEmployeeCertificationUseCase = async (
  employeeId: number,
  id: number,
  certificationRepo: Pick<mySqlEmployeeCertificationRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const row = await certificationRepo.getSingle(employeeId, id, transaction, proofInclude)
  if (!row) throw notFoundError('Employee certification', id)
  return row
}

export const employeeCertificationCreateUseCase = async (
  employeeId: number,
  input: PostApiV1HrmsEmployeesEmployeeIdCertificationsBody,
  certificationRepo: Pick<mySqlEmployeeCertificationRepoPort<Transaction>, 'create'>,
  profileRepo: ProfileRepo,
  documentRepo: DocumentRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  ensureDateRange(input.start_date, input.end_date)
  await ensureAttachmentOfEmployee(employeeId, input.attachment_id, documentRepo, transaction)
  const row = await certificationRepo.create(
    { ...pickDefined(input, FIELDS), employee_id: employeeId, created_by: input.created_by },
    transaction,
  )
  return { success: true, id: row.id }
}

export const employeeCertificationEditUseCase = async (
  employeeId: number,
  id: number,
  input: PutApiV1HrmsEmployeesEmployeeIdCertificationsIdBody,
  certificationRepo: Pick<mySqlEmployeeCertificationRepoPort<Transaction>, 'getSingle' | 'edit'>,
  documentRepo: DocumentRepo,
  transaction: Transaction,
) => {
  const row = await certificationRepo.getSingle(employeeId, id, transaction)
  if (!row) throw notFoundError('Employee certification', id)
  ensureDateRange(
    input.start_date ?? row.start_date,
    input.end_date !== undefined ? input.end_date : row.end_date,
  )
  await ensureAttachmentOfEmployee(employeeId, input.attachment_id, documentRepo, transaction)
  await certificationRepo.edit(
    employeeId,
    id,
    { ...pickDefined(input, FIELDS), updated_by: input.updated_by },
    transaction,
  )
  return { success: true }
}

export const employeeCertificationDeleteUseCase = async (
  employeeId: number,
  id: number,
  updatedBy: number | undefined,
  certificationRepo: Pick<mySqlEmployeeCertificationRepoPort<Transaction>, 'getSingle' | 'softDelete'>,
  transaction: Transaction,
) => {
  const row = await certificationRepo.getSingle(employeeId, id, transaction)
  if (!row) throw notFoundError('Employee certification', id)
  await certificationRepo.softDelete(employeeId, id, updatedBy, transaction)
  return { success: true }
}
