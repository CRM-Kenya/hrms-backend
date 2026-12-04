import { Transaction } from 'sequelize'
import {
  PostApiV1HrmsEmployeesEmployeeIdPhoneVerificationBody,
  PutApiV1HrmsEmployeesEmployeeIdProfileBody,
} from '@/domain/types/models/api.schemas'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import {
  mySqlEmployeeAddressRepoPort,
  mySqlEmployeeCertificationRepoPort,
  mySqlEmployeeEducationRepoPort,
  mySqlEmployeeExperienceRepoPort,
  mySqlEmployeeFamilyRepoPort,
} from '@/application/port/mysql/hrms/mySqlEmployeeRecordRepoPort'
import { mySqlEmployeeDocumentRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentRepoPort'
import { mySqlEmployeeDocumentTypeRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentTypeRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { MNationality } from '@/infrastructure/orm/sqlize/models/MNationality'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { MPaygrade } from '@/infrastructure/orm/sqlize/models/MPaygrade'
import {
  badRequestError,
  ensureEmployeeExists,
  pickDefined,
} from './employeeCommon'
import { addressInclude } from './employeeAddressUseCase'
import { proofInclude } from './employeeCvUseCase'
import { employeeDocumentListUseCase } from './employeeDocumentUseCase'

type ProfileRepo = mySqlEmployeeProfileRepoPort<Transaction>

const PROFILE_FIELDS: (keyof PutApiV1HrmsEmployeesEmployeeIdProfileBody)[] = [
  'place_of_birth',
  'marital_status',
  'mother_maiden_name',
  'spouse_phone_number',
  'blood_group',
  'identity_type',
  'identity_number',
  'resident_status',
  'is_person_with_disability',
  'disability_id',
  'allergies',
  'origin_country_id',
  'origin_state_id',
  'emp_comm_tel_number',
  'alternate_phone_number',
  'emp_comm_personal_email',
  'paygrade_id',
  'employment_status',
  'confirmation_date',
]

const normalisePhone = (phone?: string | null) =>
  (phone ?? '').replace(/[\s\-()]/g, '')

/* -------------------------------------------------------------------------- */
/*                         PROFILE TAB (HRMS FIELDS)                          */
/* -------------------------------------------------------------------------- */

type ProfileUpdateInput = Partial<PutApiV1HrmsEmployeesEmployeeIdProfileBody>

/**
 * Applies the HRMS profile business rules to a partial update and returns the columns to write.
 * Shared by the profile PUT and the employee bulk upload so both enforce the same rules.
 */
export const resolveProfileUpdate = async (
  employee: Awaited<ReturnType<ProfileRepo['getEmployee']>> & object,
  input: ProfileUpdateInput,
  profileRepo: Pick<ProfileRepo, 'getPaygrade' | 'getState'>,
  transaction: Transaction,
) => {
  const data = pickDefined(input, PROFILE_FIELDS)

  // paygrade must exist and be active
  if (input.paygrade_id) {
    const paygrade = await profileRepo.getPaygrade(
      input.paygrade_id,
      transaction,
    )
    if (!paygrade || Number(paygrade.is_active) !== 1) {
      throw badRequestError(
        'Paygrade not found or inactive',
        `Paygrade ${input.paygrade_id} not found or inactive`,
      )
    }
  }

  // county of origin must belong to the country of origin
  const countryId =
    input.origin_country_id !== undefined
      ? input.origin_country_id
      : employee.origin_country_id
  const stateId =
    input.origin_state_id !== undefined
      ? input.origin_state_id
      : employee.origin_state_id
  if (stateId) {
    const state = await profileRepo.getState(stateId, transaction)
    if (!state) throw badRequestError('County of origin not found')
    if (countryId && Number(state.country_id) !== Number(countryId)) {
      throw badRequestError(
        'County of origin does not belong to the country of origin',
      )
    }
  }

  // disability ID only for persons with disability
  const isPwd =
    input.is_person_with_disability ?? employee.is_person_with_disability
  if (Number(isPwd) === 1) {
    const disabilityId =
      input.disability_id !== undefined
        ? input.disability_id
        : employee.disability_id
    if (!disabilityId)
      throw badRequestError(
        'Disability ID is required for a person with disability',
      )
  } else if (input.is_person_with_disability !== undefined) {
    data.disability_id = null
  }

  // confirmed employees need a confirmation date; unconfirmed employees have none
  const status = input.employment_status ?? employee.employment_status
  if (status === 'confirmed') {
    const confirmationDate =
      input.confirmation_date !== undefined
        ? input.confirmation_date
        : employee.confirmation_date
    if (!confirmationDate)
      throw badRequestError(
        'Confirmation date is required for a confirmed employee',
      )
  } else if (input.employment_status === 'unconfirmed') {
    data.confirmation_date = null
  }

  // a new primary phone number has to be verified again
  if (
    input.emp_comm_tel_number !== undefined &&
    normalisePhone(input.emp_comm_tel_number) !==
      normalisePhone(employee.emp_comm_tel_number)
  ) {
    data.phone_verified_at = null
  }

  return data
}

export const employeeProfileUpdateUseCase = async (
  employeeId: number,
  input: PutApiV1HrmsEmployeesEmployeeIdProfileBody,
  profileRepo: Pick<
    ProfileRepo,
    'getEmployee' | 'updateEmployee' | 'getPaygrade' | 'getState'
  >,
  transaction: Transaction,
) => {
  const employee = await ensureEmployeeExists(
    employeeId,
    profileRepo,
    transaction,
  )
  const data = await resolveProfileUpdate(
    employee,
    input,
    profileRepo,
    transaction,
  )
  data.updated_by = input.updated_by
  await profileRepo.updateEmployee(employeeId, data, transaction)
  return { success: true }
}

/* -------------------------------------------------------------------------- */
/*                             PHONE VERIFICATION                             */
/* -------------------------------------------------------------------------- */

export const employeePhoneVerifyUseCase = async (
  employeeId: number,
  input: PostApiV1HrmsEmployeesEmployeeIdPhoneVerificationBody,
  profileRepo: Pick<ProfileRepo, 'getEmployee' | 'updateEmployee'>,
  transaction: Transaction,
) => {
  const employee = await ensureEmployeeExists(
    employeeId,
    profileRepo,
    transaction,
  )
  const current = normalisePhone(employee.emp_comm_tel_number)
  if (!current)
    throw badRequestError('The employee has no primary phone number')
  if (normalisePhone(input.phone_number) !== current) {
    throw badRequestError(
      'Phone number does not match the employee primary phone number',
    )
  }
  if (employee.phone_verified_at) {
    return {
      success: true,
      already_verified: true,
      phone_verified_at: employee.phone_verified_at,
    }
  }
  const verifiedAt = new Date()
  await profileRepo.updateEmployee(
    employeeId,
    { phone_verified_at: verifiedAt, updated_by: input.updated_by },
    transaction,
  )
  return {
    success: true,
    already_verified: false,
    phone_verified_at: verifiedAt,
  }
}

/* -------------------------------------------------------------------------- */
/*                     EMPLOYEE DETAILS ADMIN VIEW (TABS)                      */
/* -------------------------------------------------------------------------- */

export const EMPLOYEE_DETAIL_TABS = [
  'profile',
  'addresses',
  'family',
  'education',
  'experience',
  'certifications',
  'documents',
  'bank',
] as const
export type EmployeeDetailTab = (typeof EMPLOYEE_DETAIL_TABS)[number]

export const parseDetailTabs = (tabs?: string): EmployeeDetailTab[] => {
  if (!tabs) return [...EMPLOYEE_DETAIL_TABS]
  const requested = tabs
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
  const invalid = requested.filter(
    (t) => !(EMPLOYEE_DETAIL_TABS as readonly string[]).includes(t),
  )
  if (invalid.length)
    throw badRequestError(`Unknown tab(s): ${invalid.join(', ')}`)
  return requested as EmployeeDetailTab[]
}

export const profileInclude = [
  { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
  { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
  { model: MJobRoles, as: 'employeeJobRoles', attributes: ['id', 'name'] },
  { model: MNationality, as: 'empNationality', attributes: ['id', 'name'] },
  { model: MOffices, as: 'office', attributes: ['id', 'name'] },
  { model: MCountries, as: 'origin_country', attributes: ['id', 'name'] },
  { model: MState, as: 'origin_state', attributes: ['id', 'name'] },
  {
    model: MPaygrade,
    as: 'paygrade',
    attributes: ['id', 'name', 'code', 'designation_id'],
  },
]

export type EmployeeDetailRepos = {
  profileRepo: Pick<ProfileRepo, 'getEmployee' | 'getBankDetails'>
  addressRepo: Pick<mySqlEmployeeAddressRepoPort<Transaction>, 'listByEmployee'>
  familyRepo: Pick<mySqlEmployeeFamilyRepoPort<Transaction>, 'listByEmployee'>
  educationRepo: Pick<
    mySqlEmployeeEducationRepoPort<Transaction>,
    'listByEmployee'
  >
  experienceRepo: Pick<
    mySqlEmployeeExperienceRepoPort<Transaction>,
    'listByEmployee'
  >
  certificationRepo: Pick<
    mySqlEmployeeCertificationRepoPort<Transaction>,
    'listByEmployee'
  >
  documentRepo: Pick<
    mySqlEmployeeDocumentRepoPort<Transaction>,
    'listByEmployee'
  >
  documentTypeRepo: Pick<
    mySqlEmployeeDocumentTypeRepoPort<Transaction>,
    'listActiveMandatory'
  >
}

export const getEmployeeDetailsUseCase = async (
  employeeId: number,
  tabs: string | undefined,
  repos: EmployeeDetailRepos,
  transaction: Transaction,
) => {
  const selected = parseDetailTabs(tabs)
  await ensureEmployeeExists(employeeId, repos.profileRepo, transaction)

  const result: Record<string, unknown> = { employee_id: employeeId }
  for (const tab of selected) {
    switch (tab) {
      case 'profile':
        result.profile = await repos.profileRepo.getEmployee(
          employeeId,
          transaction,
          profileInclude,
        )
        break
      case 'addresses':
        result.addresses = await repos.addressRepo.listByEmployee(
          employeeId,
          {},
          transaction,
          addressInclude,
        )
        break
      case 'family':
        result.family = await repos.familyRepo.listByEmployee(
          employeeId,
          {},
          transaction,
        )
        break
      case 'education':
        result.education = await repos.educationRepo.listByEmployee(
          employeeId,
          {},
          transaction,
          proofInclude,
        )
        break
      case 'experience':
        result.experience = await repos.experienceRepo.listByEmployee(
          employeeId,
          {},
          transaction,
        )
        break
      case 'certifications':
        result.certifications = await repos.certificationRepo.listByEmployee(
          employeeId,
          {},
          transaction,
          proofInclude,
        )
        break
      case 'documents':
        result.documents = await employeeDocumentListUseCase(
          employeeId,
          {},
          repos.documentRepo,
          repos.documentTypeRepo,
          repos.profileRepo,
          transaction,
        )
        break
      case 'bank':
        result.bank = await repos.profileRepo.getBankDetails(
          employeeId,
          transaction,
        )
        break
    }
  }
  return result
}
