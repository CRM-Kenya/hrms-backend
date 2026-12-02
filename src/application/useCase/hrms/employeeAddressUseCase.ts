import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsEmployeesEmployeeIdAddressesBody,
  PutApiV1HrmsEmployeesEmployeeIdAddressesIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlEmployeeAddressRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeRecordRepoPort'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { mySqlEmployeeDocumentRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentRepoPort'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'
import {
  badRequestError,
  ensureAttachmentOfEmployee,
  ensureEmployeeExists,
  notFoundError,
  pickDefined,
} from './employeeCommon'

type ProfileRepo = Pick<mySqlEmployeeProfileRepoPort<Transaction>, 'getEmployee' | 'getState'>
type DocumentRepo = Pick<mySqlEmployeeDocumentRepoPort<Transaction>, 'getSingle'>

export const addressInclude = [
  { model: MCountries, as: 'country', attributes: ['id', 'name'] },
  { model: MState, as: 'state', attributes: ['id', 'name'] },
  { model: AssignEmployeeAttachment, as: 'attachment', attributes: ['id', 'path', 'file_name', 'verification_status'] },
]

const EDITABLE: (keyof PutApiV1HrmsEmployeesEmployeeIdAddressesIdBody)[] = [
  'address',
  'nearest_bus_stop',
  'nearest_land_mark',
  'city',
  'country_id',
  'state_id',
  'attachment_id',
  'is_primary',
]

/** County must belong to the selected country */
const ensureStateOfCountry = async (
  countryId: number | undefined,
  stateId: number | null | undefined,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  if (!stateId || !countryId) return
  const state = await profileRepo.getState(stateId, transaction)
  if (!state) throw badRequestError('County not found', `State ${stateId} not found`)
  if (Number(state.country_id) !== Number(countryId)) {
    throw badRequestError('County does not belong to the selected country')
  }
}

export const employeeAddressListUseCase = async (
  employeeId: number,
  addressRepo: Pick<mySqlEmployeeAddressRepoPort<Transaction>, 'listByEmployee'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  return addressRepo.listByEmployee(employeeId, {}, transaction, addressInclude)
}

export const getEmployeeAddressUseCase = async (
  employeeId: number,
  id: number,
  addressRepo: Pick<mySqlEmployeeAddressRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const address = await addressRepo.getSingle(employeeId, id, transaction, addressInclude)
  if (!address) throw notFoundError('Employee address', id)
  return address
}

export const employeeAddressCreateUseCase = async (
  employeeId: number,
  input: PostApiV1HrmsEmployeesEmployeeIdAddressesBody,
  addressRepo: Pick<mySqlEmployeeAddressRepoPort<Transaction>, 'create' | 'listByEmployee' | 'clearPrimary'>,
  profileRepo: ProfileRepo,
  documentRepo: DocumentRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  await ensureStateOfCountry(input.country_id, input.state_id, profileRepo, transaction)
  await ensureAttachmentOfEmployee(employeeId, input.attachment_id, documentRepo, transaction)

  // the first address of an employee becomes the primary address
  const existing = await addressRepo.listByEmployee(employeeId, {}, transaction)
  const isPrimary = existing.length === 0 ? 1 : input.is_primary ?? 0

  const address = await addressRepo.create(
    {
      ...pickDefined(input, EDITABLE),
      employee_id: employeeId,
      is_primary: isPrimary,
      created_by: input.created_by,
    },
    transaction,
  )
  if (isPrimary) await addressRepo.clearPrimary(employeeId, address.id, transaction)
  return { success: true, id: address.id }
}

export const employeeAddressEditUseCase = async (
  employeeId: number,
  id: number,
  input: PutApiV1HrmsEmployeesEmployeeIdAddressesIdBody,
  addressRepo: Pick<mySqlEmployeeAddressRepoPort<Transaction>, 'getSingle' | 'edit' | 'clearPrimary'>,
  profileRepo: ProfileRepo,
  documentRepo: DocumentRepo,
  transaction: Transaction,
) => {
  const address = await addressRepo.getSingle(employeeId, id, transaction)
  if (!address) throw notFoundError('Employee address', id)

  const countryId = input.country_id ?? address.country_id
  const stateId = input.state_id !== undefined ? input.state_id : address.state_id
  await ensureStateOfCountry(countryId, stateId, profileRepo, transaction)
  await ensureAttachmentOfEmployee(employeeId, input.attachment_id, documentRepo, transaction)

  await addressRepo.edit(employeeId, id, { ...pickDefined(input, EDITABLE), updated_by: input.updated_by }, transaction)
  if (input.is_primary === 1) await addressRepo.clearPrimary(employeeId, id, transaction)
  return { success: true }
}

export const employeeAddressDeleteUseCase = async (
  employeeId: number,
  id: number,
  updatedBy: number | undefined,
  addressRepo: Pick<mySqlEmployeeAddressRepoPort<Transaction>, 'getSingle' | 'softDelete'>,
  transaction: Transaction,
) => {
  const address = await addressRepo.getSingle(employeeId, id, transaction)
  if (!address) throw notFoundError('Employee address', id)
  await addressRepo.softDelete(employeeId, id, updatedBy, transaction)
  return { success: true }
}
