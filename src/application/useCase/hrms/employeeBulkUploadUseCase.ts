import { Transaction } from 'sequelize'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '@/application/services/bulkUpload/bulkUploadService'
import {
  TBulkUploadColumn,
  TBulkUploadFile,
  TBulkUploadRow,
} from '@/application/services/bulkUpload/bulkUploadTypes'
import { mySqlEmployeeBulkRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeBulkRepoPort'
import { mySqlEmployeeProfileRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeProfileRepoPort'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { resolveProfileUpdate } from './employeeProfileUseCase'

/**
 * Bulk update of employee information (HRIS > Employees > Bulk upload).
 * Employees are matched by employee code. Only the cells that have a value are changed; an empty cell leaves
 * the current value as it is. Every row goes through the same rules as the profile update API.
 */
type TColumnKey =
  | 'code'
  | 'place_of_birth'
  | 'marital_status'
  | 'mother_maiden_name'
  | 'spouse_phone_number'
  | 'blood_group'
  | 'identity_type'
  | 'identity_number'
  | 'resident_status'
  | 'is_person_with_disability'
  | 'disability_id'
  | 'allergies'
  | 'origin_country'
  | 'origin_state'
  | 'alternate_phone_number'
  | 'employment_status'
  | 'confirmation_date'

export const EMPLOYEE_BULK_TEMPLATE_FILE_NAME =
  'bulk-upload-employee-information-template.csv'
export const EMPLOYEE_BULK_DATE_FORMATS = [
  'DD/MM/YYYY',
  'D/M/YYYY',
  'DD-MM-YYYY',
  'D-M-YYYY',
  'YYYY-MM-DD',
]

export const MARITAL_STATUSES = [
  'single',
  'married',
  'divorced',
  'widowed',
  'separated',
] as const
export const RESIDENT_STATUSES = ['resident', 'non_resident'] as const
export const EMPLOYMENT_STATUSES = ['unconfirmed', 'confirmed'] as const
export const BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const
export const IDENTITY_TYPES = [
  'National ID',
  'Passport',
  'Alien ID',
  'Birth Certificate',
] as const

export const EMPLOYEE_BULK_COLUMNS: TBulkUploadColumn<TColumnKey>[] = [
  {
    key: 'code',
    header: 'Employee_Code (Staff ID)',
    aliases: ['Employee Code', 'Staff ID', 'Employee_Code'],
    required: true,
  },
  { key: 'place_of_birth', header: 'Place of birth' },
  { key: 'marital_status', header: 'Marital status' },
  {
    key: 'mother_maiden_name',
    header: "Mother's maiden name",
    aliases: ['Mother maiden name'],
  },
  { key: 'spouse_phone_number', header: 'Spouse phone number' },
  { key: 'blood_group', header: 'Blood group' },
  { key: 'identity_type', header: 'Identity type' },
  { key: 'identity_number', header: 'Identity number' },
  { key: 'resident_status', header: 'Resident status' },
  {
    key: 'is_person_with_disability',
    header: 'Person with disability (Yes/No)',
    aliases: ['Person with disability'],
  },
  { key: 'disability_id', header: 'Disability ID' },
  { key: 'allergies', header: 'Allergies' },
  { key: 'origin_country', header: 'Country of origin' },
  { key: 'origin_state', header: 'County of origin' },
  { key: 'alternate_phone_number', header: 'Alternate phone number' },
  { key: 'employment_status', header: 'Employment status' },
  {
    key: 'confirmation_date',
    header: 'Confirmation date (DD/MM/YYYY)',
    aliases: ['Confirmation date'],
  },
]

const header = (key: TColumnKey) =>
  EMPLOYEE_BULK_COLUMNS.find((column) => column.key === key)!.header

export const employeeBulkTemplateUseCase = () => ({
  fileName: EMPLOYEE_BULK_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(EMPLOYEE_BULK_COLUMNS),
})

const norm = (value: string) => value.trim().toLowerCase()

/** "Non resident", "non-resident" and "non_resident" all mean the same value */
const canonical = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')

const yesNo = (
  value: Parameters<typeof bulkCell.text>[0],
  column: string,
): 0 | 1 | null => {
  const text = bulkCell.text(value, column)
  if (text === null) return null
  const lowered = norm(text)
  if (['yes', 'y', '1', 'true'].includes(lowered)) return 1
  if (['no', 'n', '0', 'false'].includes(lowered)) return 0
  throw new BulkUploadRowError(`${column} must be Yes or No`, column, value)
}

/** Maps a profile-rule HttpError (400) to a row error so one bad row does not abort the upload */
const asRowError = (error: unknown, column: string, value: unknown) => {
  if (error instanceof HttpError && error.statusCode === 400) {
    return new BulkUploadRowError(error.message, column, value as never)
  }
  return error
}

export const employeeBulkUploadUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; updatedBy?: number },
  bulkRepo: mySqlEmployeeBulkRepoPort<Transaction>,
  profileRepo: Pick<
    mySqlEmployeeProfileRepoPort<Transaction>,
    'updateEmployee'
  >,
  transaction: Transaction,
) => {
  const rows = await parseBulkUploadFile(file, EMPLOYEE_BULK_COLUMNS)

  const rowsByCode = new Map<string, number[]>()
  for (const row of rows) {
    const code = bulkCell.text(row.values.code, header('code'))
    if (!code) continue
    const codeRows = rowsByCode.get(norm(code)) ?? []
    codeRows.push(row.rowNumber)
    rowsByCode.set(norm(code), codeRows)
  }

  const employees = await bulkRepo.findByCodes(
    [...rowsByCode.keys()],
    transaction,
  )
  const employeeByCode = new Map(
    employees.map((employee) => [norm(employee.code), employee]),
  )

  const [countries, states] = await Promise.all([
    bulkRepo.listCountries(transaction),
    bulkRepo.listStates(transaction),
  ])
  // The profile rules read the county from this list, so a row costs no extra query.
  // The pay grade is the designation, so the bulk file never sets paygrade_id.
  const lookups = {
    getPaygrade: async () => null,
    getState: async (id: number) =>
      states.find((s) => Number(s.id) === Number(id)) ?? null,
  }

  const mapRow = async (row: TBulkUploadRow<TColumnKey>) => {
    const { values } = row
    const code = bulkCell.text(values.code, header('code'), true)!

    const codeRows = rowsByCode.get(norm(code))!
    if (codeRows.length > 1) {
      throw new BulkUploadRowError(
        `Employee code is repeated in the file (rows ${codeRows.join(', ')})`,
        header('code'),
        code,
      )
    }
    const employee = employeeByCode.get(norm(code))
    if (!employee)
      throw new BulkUploadRowError(
        'Employee not found for this employee code',
        header('code'),
        code,
      )

    const input: Record<string, unknown> = {}
    const put = (key: string, value: unknown) => {
      if (value !== null && value !== undefined) input[key] = value
    }

    put(
      'place_of_birth',
      bulkCell.text(values.place_of_birth, header('place_of_birth')),
    )
    put(
      'mother_maiden_name',
      bulkCell.text(values.mother_maiden_name, header('mother_maiden_name')),
    )
    put(
      'spouse_phone_number',
      bulkCell.text(values.spouse_phone_number, header('spouse_phone_number')),
    )
    put(
      'identity_number',
      bulkCell.text(values.identity_number, header('identity_number')),
    )
    put('allergies', bulkCell.text(values.allergies, header('allergies')))
    put(
      'disability_id',
      bulkCell.text(values.disability_id, header('disability_id')),
    )
    put(
      'alternate_phone_number',
      bulkCell.text(
        values.alternate_phone_number,
        header('alternate_phone_number'),
      ),
    )
    put(
      'marital_status',
      bulkCell.enum(
        values.marital_status,
        header('marital_status'),
        MARITAL_STATUSES,
      ),
    )
    put(
      'blood_group',
      bulkCell.enum(values.blood_group, header('blood_group'), BLOOD_GROUPS),
    )
    put(
      'identity_type',
      bulkCell.enum(
        values.identity_type,
        header('identity_type'),
        IDENTITY_TYPES,
      ),
    )
    put(
      'employment_status',
      bulkCell.enum(
        values.employment_status,
        header('employment_status'),
        EMPLOYMENT_STATUSES,
      ),
    )
    put(
      'is_person_with_disability',
      yesNo(
        values.is_person_with_disability,
        header('is_person_with_disability'),
      ),
    )
    put(
      'confirmation_date',
      bulkCell.date(
        values.confirmation_date,
        header('confirmation_date'),
        EMPLOYEE_BULK_DATE_FORMATS,
      ),
    )

    const resident = bulkCell.text(
      values.resident_status,
      header('resident_status'),
    )
    if (resident !== null) {
      const match = RESIDENT_STATUSES.find(
        (status) => status === canonical(resident),
      )
      if (!match) {
        throw new BulkUploadRowError(
          `${header(
            'resident_status',
          )} must be one of: ${RESIDENT_STATUSES.join(', ')}`,
          header('resident_status'),
          resident,
        )
      }
      input.resident_status = match
    }

    const countryName = bulkCell.text(
      values.origin_country,
      header('origin_country'),
    )
    if (countryName !== null) {
      const country = countries.find((c) => norm(c.name) === norm(countryName))
      if (!country)
        throw new BulkUploadRowError(
          'Country of origin not found',
          header('origin_country'),
          countryName,
        )
      input.origin_country_id = country.id
    }

    const stateName = bulkCell.text(values.origin_state, header('origin_state'))
    if (stateName !== null) {
      const countryId = Number(
        input.origin_country_id ?? employee.origin_country_id ?? 0,
      )
      // a county is only stored together with its country, so a country (in the file or on file) is required
      const state = countryId
        ? states.find(
            (s) =>
              norm(s.name) === norm(stateName) &&
              Number(s.country_id) === countryId,
          )
        : undefined
      if (!state) {
        throw new BulkUploadRowError(
          countryId
            ? 'County of origin not found in the country of origin'
            : 'County of origin needs a country of origin',
          header('origin_state'),
          stateName,
        )
      }
      input.origin_state_id = state.id
    }

    if (!Object.keys(input).length) {
      throw new BulkUploadRowError(
        'Row has no values to update',
        header('code'),
        code,
      )
    }

    try {
      const data = await resolveProfileUpdate(
        employee,
        input,
        lookups,
        transaction,
      )
      data.updated_by = options.updatedBy
      return { employeeId: Number(employee.id), data }
    } catch (error) {
      throw asRowError(error, header('code'), code)
    }
  }

  return processBulkUpload({
    rows,
    mapRow,
    persistRow: ({ data }) =>
      profileRepo.updateEmployee(data.employeeId, data.data, transaction),
    dryRun: options.dryRun,
  })
}
