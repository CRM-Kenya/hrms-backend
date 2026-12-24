import path from 'path'
import { Transaction } from 'sequelize'
import { mySqlEmployeeDocumentTypeRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentTypeRepoPort'
import {
  mySqlDocumentTypeSettingRepoPort,
  TDocumentTypeSettingInput,
} from '@/application/port/mysql/hrms/mySqlDocumentTypeSettingRepoPort'
import {
  employeeDocumentTypeActiveListUseCase,
  employeeDocumentTypeCreateUseCase,
  employeeDocumentTypeDeleteUseCase,
  employeeDocumentTypeEditUseCase,
  employeeDocumentTypeListUseCase,
  getEmployeeDocumentTypeUseCase,
} from './employeeDocumentTypeUseCase'
import { badRequestError } from './employeeCommon'

/*
 * HRIS > Employee Settings > Documents. A document type is the CRM master row (name, code, flags) plus the HRMS
 * settings shown on the screen: description, copies required, accepted formats, template file and expiry.
 */

type TypeRepo = mySqlEmployeeDocumentTypeRepoPort<Transaction>
type SettingRepo = mySqlDocumentTypeSettingRepoPort<Transaction>

export const TEMPLATE_EXTENSIONS = ['doc', 'docx', 'pdf', 'jpg', 'jpeg', 'png'] as const
export const TEMPLATE_MAX_BYTES = 10 * 1024 * 1024

/** Uploads a template file and returns its storage key (S3 in production, injectable in tests) */
export type TemplateUploader = (file: Express.Multer.File) => Promise<string>

/** "PDF, .png ,jpg" or ['PDF', '.png'] -> "pdf,png,jpg" (lower case, no dots, no duplicates) */
export const normaliseFormats = (input: string | string[] | null | undefined): string => {
  const parts = Array.isArray(input) ? input : String(input ?? '').split(',')
  const seen = new Set<string>()
  for (const raw of parts) {
    const format = raw.trim().toLowerCase().replace(/^\./, '')
    if (!format) continue
    if (!/^[a-z0-9]{1,6}$/.test(format)) {
      throw badRequestError(`"${raw.trim()}" is not a valid file format`, `Invalid accepted format "${raw.trim()}"`)
    }
    seen.add(format)
  }
  return [...seen].join(',')
}

/** KRA PIN -> KRA_PIN, at most 30 characters */
export const codeFromName = (name: string): string =>
  name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30) || 'DOCUMENT'

export const validateTemplateFile = (file: Express.Multer.File) => {
  const extension = path.extname(file.originalname).replace('.', '').toLowerCase()
  if (!(TEMPLATE_EXTENSIONS as readonly string[]).includes(extension)) {
    throw badRequestError(`Template must be ${TEMPLATE_EXTENSIONS.join(', ')}`, `Template type "${extension}" not allowed`)
  }
  if (file.size > TEMPLATE_MAX_BYTES) throw badRequestError('Template must be 10MB or smaller')
}

type TSettingFields = {
  description?: string | null
  copies_required?: number
  accepted_formats?: string | string[] | null
  expires?: number
}

const withSettings = <R extends { id: number }>(type: R, setting?: TDocumentTypeSettingInput | null) => {
  const plain = (typeof (type as { toJSON?: () => object }).toJSON === 'function'
    ? (type as unknown as { toJSON: () => R }).toJSON()
    : type) as R
  return {
    ...plain,
    description: setting?.description ?? null,
    copies_required: Number(setting?.copies_required ?? 1),
    accepted_formats: setting?.accepted_formats ?? '',
    expires: Number(setting?.expires ?? 0),
    template_path: setting?.template_path ?? null,
  }
}

const attachSettings = async <R extends { id: number }>(
  types: R[],
  settingRepo: Pick<SettingRepo, 'findByTypeIds'>,
  transaction: Transaction,
) => {
  const settings = await settingRepo.findByTypeIds(types.map((t) => Number(t.id)), transaction)
  const byType = new Map(settings.map((s) => [Number(s.document_type_id), s]))
  return types.map((t) => withSettings(t, byType.get(Number(t.id))))
}

/** A unique code made from the name: KRA_PIN, KRA_PIN_2 ... */
const uniqueCode = async (name: string, repo: Pick<TypeRepo, 'findByNameOrCode'>, transaction: Transaction) => {
  const base = codeFromName(name)
  for (let n = 1; n < 100; n += 1) {
    const suffix = n === 1 ? '' : `_${n}`
    const code = `${base.slice(0, 30 - suffix.length)}${suffix}`
    if (!(await repo.findByNameOrCode(undefined, code, transaction))) return code
  }
  throw badRequestError('Could not generate a code for this document type')
}

export const documentSettingCreateUseCase = async (
  input: { name: string; code?: string; category?: string; is_mandatory?: number; is_active?: number; created_by?: number; organization_id?: number | null } & TSettingFields,
  file: Express.Multer.File | undefined,
  uploadTemplate: TemplateUploader,
  typeRepo: Pick<TypeRepo, 'create' | 'findByNameOrCode'>,
  settingRepo: Pick<SettingRepo, 'upsert'>,
  transaction: Transaction,
) => {
  const formats = normaliseFormats(input.accepted_formats)
  if (!formats && !file) {
    throw badRequestError('Add accepted formats or upload a template', 'Accepted formats are required without a template')
  }
  if (file) validateTemplateFile(file)
  const code = input.code?.trim() || (await uniqueCode(input.name, typeRepo, transaction))
  const created = await employeeDocumentTypeCreateUseCase(
    {
      name: input.name,
      code,
      category: input.category as never,
      is_mandatory: input.is_mandatory as never,
      is_active: input.is_active as never,
      organization_id: input.organization_id as never,
      created_by: input.created_by,
    },
    typeRepo,
    transaction,
  )
  const settings: TDocumentTypeSettingInput = {
    description: input.description?.trim() || null,
    copies_required: Number(input.copies_required ?? 1),
    accepted_formats: formats || null,
    expires: Number(input.expires ?? 0),
    template_path: file ? await uploadTemplate(file) : null,
  }
  await settingRepo.upsert(created.id, settings, input.created_by, transaction)
  return created
}

export const documentSettingEditUseCase = async (
  id: number,
  input: { name?: string; code?: string; category?: string; is_mandatory?: number; is_active?: number; updated_by?: number; remove_template?: number } & TSettingFields,
  file: Express.Multer.File | undefined,
  uploadTemplate: TemplateUploader,
  typeRepo: Pick<TypeRepo, 'edit' | 'findByNameOrCode' | 'getSingle'>,
  settingRepo: Pick<SettingRepo, 'upsert' | 'findByTypeIds'>,
  transaction: Transaction,
) => {
  await getEmployeeDocumentTypeUseCase(id, typeRepo, transaction)
  const [current] = await settingRepo.findByTypeIds([id], transaction)
  if (file) validateTemplateFile(file)

  const settings: TDocumentTypeSettingInput = {}
  if (input.description !== undefined) settings.description = input.description?.trim() || null
  if (input.copies_required !== undefined) settings.copies_required = Number(input.copies_required)
  if (input.expires !== undefined) settings.expires = Number(input.expires)
  if (input.accepted_formats !== undefined) settings.accepted_formats = normaliseFormats(input.accepted_formats) || null
  if (file) settings.template_path = await uploadTemplate(file)
  else if (Number(input.remove_template) === 1) settings.template_path = null

  const formats = settings.accepted_formats !== undefined ? settings.accepted_formats : current?.accepted_formats
  const template = settings.template_path !== undefined ? settings.template_path : current?.template_path
  if (!formats && !template) {
    throw badRequestError('Add accepted formats or upload a template', 'Accepted formats are required without a template')
  }

  await employeeDocumentTypeEditUseCase(
    id,
    {
      name: input.name,
      code: input.code,
      category: input.category as never,
      is_mandatory: input.is_mandatory as never,
      is_active: input.is_active as never,
      updated_by: input.updated_by,
    },
    typeRepo,
    transaction,
  )
  if (Object.keys(settings).length) await settingRepo.upsert(id, settings, input.updated_by, transaction)
  return { success: true }
}

export const documentSettingListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  isActive: string,
  category: string,
  typeRepo: Pick<TypeRepo, 'list'>,
  settingRepo: Pick<SettingRepo, 'findByTypeIds'>,
  transaction: Transaction,
) => {
  const result = (await employeeDocumentTypeListUseCase(
    page,
    pageSize,
    searchQueryByColumn,
    sortDirection,
    isActive,
    category,
    typeRepo,
    transaction,
  )) as { rows: { id: number }[]; count: number }
  return { ...result, rows: await attachSettings(result.rows, settingRepo, transaction) }
}

export const documentSettingActiveListUseCase = async (
  category: string | undefined,
  typeRepo: Pick<TypeRepo, 'listActive'>,
  settingRepo: Pick<SettingRepo, 'findByTypeIds'>,
  transaction: Transaction,
) => attachSettings(await employeeDocumentTypeActiveListUseCase(category, typeRepo, transaction), settingRepo, transaction)

export const documentSettingGetUseCase = async (
  id: number,
  typeRepo: Pick<TypeRepo, 'getSingle'>,
  settingRepo: Pick<SettingRepo, 'findByTypeIds'>,
  transaction: Transaction,
) => {
  const type = await getEmployeeDocumentTypeUseCase(id, typeRepo, transaction)
  const [row] = await attachSettings([type], settingRepo, transaction)
  return row
}

export const documentSettingDeleteUseCase = async (
  id: number,
  updatedBy: number | undefined,
  typeRepo: Pick<TypeRepo, 'getSingle' | 'countUsage' | 'delete' | 'edit'>,
  settingRepo: Pick<SettingRepo, 'deleteByType'>,
  transaction: Transaction,
) => {
  const result = await employeeDocumentTypeDeleteUseCase(id, updatedBy, typeRepo, transaction)
  if (!result.deactivated) await settingRepo.deleteByType(id, transaction)
  return result
}
