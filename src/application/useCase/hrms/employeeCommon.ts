import { Transaction } from 'sequelize'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { mySqlEmployeeDocumentRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentRepoPort'

export const notFoundError = (what: string, id: number) =>
  new HttpError({
    statusCode: StatusCodes.NOT_FOUND,
    message: { tag: `${what} not found` },
    description: `${what} ${id} not found`,
  })

export const badRequestError = (tag: string, description?: string) =>
  new HttpError({
    statusCode: StatusCodes.BAD_REQUEST,
    message: { tag },
    description: description ?? tag,
  })

export const conflictError = (tag: string, description?: string) =>
  new HttpError({
    statusCode: StatusCodes.CONFLICT,
    message: { tag },
    description: description ?? tag,
  })

export const ensureEmployeeExists = async (
  employeeId: number,
  profileRepo: Pick<mySqlEmployeeProfileRepoPort<Transaction>, 'getEmployee'>,
  transaction: Transaction,
) => {
  const employee = await profileRepo.getEmployee(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  return employee
}

/** end must not be before start (both YYYY-MM-DD) */
export const ensureDateRange = (start?: string | null, end?: string | null, label = 'End date') => {
  if (start && end && end < start) {
    throw badRequestError(`${label} must not be before the start date`)
  }
}

/** A proof attachment must be an active document of the same employee */
export const ensureAttachmentOfEmployee = async (
  employeeId: number,
  attachmentId: number | null | undefined,
  documentRepo: Pick<mySqlEmployeeDocumentRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  if (attachmentId === null || attachmentId === undefined) return
  const doc = await documentRepo.getSingle(employeeId, attachmentId, transaction)
  if (!doc) {
    throw badRequestError(
      'Attachment is not a document of this employee',
      `Attachment ${attachmentId} is not an active document of employee ${employeeId}`,
    )
  }
}

/** Copies only the keys that are present in the input (PUT = partial update) */
export const pickDefined = (input: object, keys: readonly string[]): Record<string, unknown> => {
  const source = input as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    if (source[key] !== undefined) out[key] = source[key]
  }
  return out
}
