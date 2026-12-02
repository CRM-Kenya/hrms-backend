import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsEmployeesEmployeeIdFamilyBody,
  PutApiV1HrmsEmployeesEmployeeIdFamilyIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlEmployeeFamilyRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeRecordRepoPort'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { ensureEmployeeExists, notFoundError, pickDefined } from './employeeCommon'

type ProfileRepo = Pick<mySqlEmployeeProfileRepoPort<Transaction>, 'getEmployee'>

export const FAMILY_DETAIL_TYPES = ['dependant', 'family', 'next_of_kin'] as const

const EDITABLE: (keyof PutApiV1HrmsEmployeesEmployeeIdFamilyIdBody)[] = [
  'detail_type',
  'title',
  'first_name',
  'surname',
  'dep_relation',
  'dep_dob',
  'dep_gender',
  'dep_nationality_id',
  'email',
  'phone_number',
  'address',
]

/** employee_dependent_details.dependent_name (NOT NULL, 50) keeps the full name for the CRM screens */
export const buildDependentName = (firstName?: string | null, surname?: string | null) =>
  [firstName, surname]
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(' ')
    .slice(0, 50)

export const employeeFamilyListUseCase = async (
  employeeId: number,
  detailType: string | undefined,
  familyRepo: Pick<mySqlEmployeeFamilyRepoPort<Transaction>, 'listByEmployee'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  const where = detailType ? { detail_type: detailType } : {}
  return familyRepo.listByEmployee(employeeId, where, transaction)
}

export const getEmployeeFamilyUseCase = async (
  employeeId: number,
  id: number,
  familyRepo: Pick<mySqlEmployeeFamilyRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const member = await familyRepo.getSingle(employeeId, id, transaction)
  if (!member) throw notFoundError('Employee family member', id)
  return member
}

export const employeeFamilyCreateUseCase = async (
  employeeId: number,
  input: PostApiV1HrmsEmployeesEmployeeIdFamilyBody,
  familyRepo: Pick<mySqlEmployeeFamilyRepoPort<Transaction>, 'create'>,
  profileRepo: ProfileRepo,
  transaction: Transaction,
) => {
  await ensureEmployeeExists(employeeId, profileRepo, transaction)
  const member = await familyRepo.create(
    {
      ...pickDefined(input, EDITABLE),
      employee_id: employeeId,
      dependent_name: buildDependentName(input.first_name, input.surname),
      is_active: 1,
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: member.id }
}

export const employeeFamilyEditUseCase = async (
  employeeId: number,
  id: number,
  input: PutApiV1HrmsEmployeesEmployeeIdFamilyIdBody,
  familyRepo: Pick<mySqlEmployeeFamilyRepoPort<Transaction>, 'getSingle' | 'edit'>,
  transaction: Transaction,
) => {
  const member = await familyRepo.getSingle(employeeId, id, transaction)
  if (!member) throw notFoundError('Employee family member', id)

  const data: Record<string, unknown> = { ...pickDefined(input, EDITABLE), updated_by: input.updated_by }
  if (input.first_name !== undefined || input.surname !== undefined) {
    data.dependent_name = buildDependentName(
      input.first_name ?? member.first_name,
      input.surname !== undefined ? input.surname : member.surname,
    )
  }
  await familyRepo.edit(employeeId, id, data, transaction)
  return { success: true }
}

export const employeeFamilyDeleteUseCase = async (
  employeeId: number,
  id: number,
  updatedBy: number | undefined,
  familyRepo: Pick<mySqlEmployeeFamilyRepoPort<Transaction>, 'getSingle' | 'softDelete'>,
  transaction: Transaction,
) => {
  const member = await familyRepo.getSingle(employeeId, id, transaction)
  if (!member) throw notFoundError('Employee family member', id)
  await familyRepo.softDelete(employeeId, id, updatedBy, transaction)
  return { success: true }
}
