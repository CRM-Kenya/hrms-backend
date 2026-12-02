import { Transaction } from 'sequelize'
import {
  GetApiV1HrmsEmployeesEmployeeIdDocumentsParams,
  PutApiV1HrmsEmployeesEmployeeIdDocumentsIdBody,
  PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBody,
} from '@/domain/types/models/api.schemas'
import { mySqlEmployeeDocumentRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentRepoPort'
import { mySqlEmployeeDocumentTypeRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentTypeRepoPort'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { badRequestError, conflictError, ensureEmployeeExists, notFoundError } from './employeeCommon'

type DocumentRepo = mySqlEmployeeDocumentRepoPort<Transaction>
type DocumentTypeRepo = mySqlEmployeeDocumentTypeRepoPort<Transaction>
type ProfileRepo = Pick<mySqlEmployeeProfileRepoPort<Transaction>, 'getEmployee'>

/** Uploads a file and returns its storage key (S3 in production, injectable in tests) */
export type FileUploader = (file: Express.Multer.File, employeeCode: string) => Promise<string>

const ensureActiveType = async (
  documentTypeId: number,
  typeRepo: Pick<DocumentTypeRepo, 'getSingle'>,
  transaction: Transaction,
) => {
  const type = await typeRepo.getSingle(documentTypeId, transaction)
  if (!type || Number(type.is_active) !== 1) {
    throw badRequestError('Document type not found or inactive', `Document type ${documentTypeId} not found or inactive`)
  }
  return type
}

export const employeeDocumentListUseCase = async (
  employeeId: number,
  filters: GetApiV1HrmsEmployeesEmployeeIdDocumentsParams,
  documentRepo: Pick<DocumentRepo, 'listByEmployee'>,
  typeRepo: Pick<DocumentTypeRepo, 'listActiveMandatory'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  const where: Record<string, unknown> = {}
  if (filters.document_type_id) where.document_type_id = Number(filters.document_type_id)
  if (filters.verification_status) where.verification_status = filters.verification_status

  const documents = await documentRepo.listByEmployee(employeeId, where, transaction)

  // mandatory types are checked against all active documents, not only the filtered ones
  const allDocuments = Object.keys(where).length
    ? await documentRepo.listByEmployee(employeeId, {}, transaction)
    : documents
  const uploadedTypes = new Set(allDocuments.map((d) => Number(d.document_type_id)))
  const mandatory = await typeRepo.listActiveMandatory(transaction)
  const missingMandatory = mandatory.filter((t) => !uploadedTypes.has(Number(t.id)))

  return { documents, missing_mandatory: missingMandatory }
}

export const employeeDocumentUploadUseCase = async (
  employeeId: number,
  input: { document_type_id: number; created_by?: number },
  file: Express.Multer.File | undefined,
  uploadFile: FileUploader,
  documentRepo: Pick<DocumentRepo, 'create' | 'deactivateByType'>,
  typeRepo: Pick<DocumentTypeRepo, 'getSingle'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  if (!file) throw badRequestError('File is required')
  const employee = await ensureEmployeeExists(employeeId, profileRepo, transaction)
  const type = await ensureActiveType(input.document_type_id, typeRepo, transaction)

  const path = await uploadFile(file, employee.code || String(employeeId))

  // a type without "allow multiple" keeps only the latest upload active
  if (Number(type.allow_multiple) !== 1) {
    await documentRepo.deactivateByType(employeeId, Number(type.id), input.created_by, transaction)
  }
  const document = await documentRepo.create(
    {
      employee_id: employeeId,
      document_type_id: Number(type.id),
      path,
      file_name: file.originalname,
      is_active: 1,
      verification_status: 'pending',
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: document.id, path }
}

export const employeeDocumentEditUseCase = async (
  employeeId: number,
  id: number,
  input: PutApiV1HrmsEmployeesEmployeeIdDocumentsIdBody,
  documentRepo: Pick<DocumentRepo, 'getSingle' | 'edit' | 'countActiveByType'>,
  typeRepo: Pick<DocumentTypeRepo, 'getSingle'>,
  transaction: Transaction,
) => {
  const document = await documentRepo.getSingle(employeeId, id, transaction)
  if (!document) throw notFoundError('Employee document', id)
  const type = await ensureActiveType(input.document_type_id, typeRepo, transaction)

  if (Number(type.allow_multiple) !== 1) {
    const others = await documentRepo.countActiveByType(employeeId, Number(type.id), transaction, id)
    if (others > 0) {
      throw conflictError(
        'The employee already has a document of this type',
        `Document type ${type.id} allows one document per employee`,
      )
    }
  }
  await documentRepo.edit(
    employeeId,
    id,
    {
      document_type_id: Number(type.id),
      verification_status: 'pending',
      verified_by: null,
      verified_at: null,
      verification_remarks: null,
      updated_by: input.updated_by,
    },
    transaction,
  )
  return { success: true }
}

export const employeeDocumentDeleteUseCase = async (
  employeeId: number,
  id: number,
  updatedBy: number | undefined,
  documentRepo: Pick<DocumentRepo, 'getSingle' | 'edit'>,
  transaction: Transaction,
) => {
  const document = await documentRepo.getSingle(employeeId, id, transaction)
  if (!document) throw notFoundError('Employee document', id)
  await documentRepo.edit(employeeId, id, { is_active: 0, updated_by: updatedBy }, transaction)
  return { success: true }
}

export const employeeDocumentVerifyUseCase = async (
  employeeId: number,
  id: number,
  input: PutApiV1HrmsEmployeesEmployeeIdDocumentsIdVerificationBody,
  documentRepo: Pick<DocumentRepo, 'getSingle' | 'edit'>,
  transaction: Transaction,
) => {
  const document = await documentRepo.getSingle(employeeId, id, transaction)
  if (!document) throw notFoundError('Employee document', id)
  if (input.updated_by !== undefined && Number(input.updated_by) === Number(employeeId)) {
    throw badRequestError('You cannot verify your own documents')
  }
  const remarks = input.verification_remarks?.trim() || null
  if (input.verification_status === 'rejected' && !remarks) {
    throw badRequestError('Remarks are required when rejecting a document')
  }
  await documentRepo.edit(
    employeeId,
    id,
    {
      verification_status: input.verification_status,
      verification_remarks: remarks,
      verified_by: input.updated_by ?? null,
      verified_at: new Date(),
      updated_by: input.updated_by,
    },
    transaction,
  )
  return { success: true }
}
