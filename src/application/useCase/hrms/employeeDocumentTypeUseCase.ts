import { chooseOrganization } from '@/infrastructure/orm/sqlize/orgScope'
import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TModelsArray, TModuleIncluded, TSort, TWhereClause } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsEmployeeDocumentTypesBody,
  PutApiV1HrmsEmployeeDocumentTypesIdBody,
} from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { mySqlEmployeeDocumentTypeRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentTypeRepoPort'
import { mySqlEmployeeDocumentTypeDataRepository as employeeDocumentTypeData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlEmployeeDocumentTypeDataRepository'
import { conflictError, notFoundError } from './employeeCommon'

type Repo = mySqlEmployeeDocumentTypeRepoPort<Transaction>

const ensureUnique = async (
  name: string | undefined,
  code: string | undefined,
  repo: Pick<Repo, 'findByNameOrCode'>,
  transaction: Transaction,
  excludeId?: number,
) => {
  const existing = await repo.findByNameOrCode(name, code, transaction, excludeId)
  if (existing) {
    throw conflictError(
      'Document type with this name or code already exists',
      `Document type "${name ?? ''}" / "${code ?? ''}" already exists`,
    )
  }
}

const ensureExists = async (id: number, repo: Pick<Repo, 'getSingle'>, transaction: Transaction) => {
  const row = await repo.getSingle(id, transaction)
  if (!row) throw notFoundError('Document type', id)
  return row
}

export const employeeDocumentTypeCreateUseCase = async (
  input: PostApiV1HrmsEmployeeDocumentTypesBody & { code: string },
  repo: Pick<Repo, 'create' | 'findByNameOrCode'>,
  transaction: Transaction,
) => {
  const name = input.name.trim()
  const code = input.code.trim().toUpperCase()
  await ensureUnique(name, code, repo, transaction)
  const row = await repo.create(
    {
      name,
      code,
      category: input.category ?? 'personal_document',
      allow_multiple: input.allow_multiple ?? 0,
      is_mandatory: input.is_mandatory ?? 0,
      is_active: input.is_active ?? 1,
      organization_id: chooseOrganization(input.organization_id) ?? undefined,
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: row.id }
}

export const employeeDocumentTypeEditUseCase = async (
  id: number,
  input: PutApiV1HrmsEmployeeDocumentTypesIdBody,
  repo: Pick<Repo, 'edit' | 'findByNameOrCode' | 'getSingle'>,
  transaction: Transaction,
) => {
  await ensureExists(id, repo, transaction)
  const data: PutApiV1HrmsEmployeeDocumentTypesIdBody = { updated_by: input.updated_by }
  if (input.name !== undefined) data.name = input.name.trim()
  if (input.code !== undefined) data.code = input.code.trim().toUpperCase()
  if (data.name !== undefined || data.code !== undefined) {
    await ensureUnique(data.name, data.code, repo, transaction, id)
  }
  if (input.category !== undefined) data.category = input.category
  if (input.allow_multiple !== undefined) data.allow_multiple = input.allow_multiple
  if (input.is_mandatory !== undefined) data.is_mandatory = input.is_mandatory
  if (input.is_active !== undefined) data.is_active = input.is_active
  await repo.edit(id, data, transaction)
  return { success: true }
}

export const employeeDocumentTypeListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  isActive: string,
  category: string,
  repo: Pick<Repo, 'list'>,
  transaction: Transaction,
) => {
  const parsedSearch: SearchParams = searchQueryByColumn ? JSON.parse(searchQueryByColumn) : {}
  const multipleSort: TSort = sortDirection ? JSON.parse(sortDirection) : []

  const conditions: Record<string, unknown>[] = []
  if (isActive !== '' && isActive !== undefined) conditions.push({ is_active: Number(isActive) })
  if (category) conditions.push({ category })
  const whereClause = { [Op.and]: conditions } as TWhereClause

  const columns: string[] = Object.keys(employeeDocumentTypeData.mEmployeeDocumentType.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )
  const include: TModuleIncluded<TModelsArray> = []

  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    columns,
    repo,
    transaction,
    include,
    '',
    '',
    '',
    whereClause,
  )
}

export const employeeDocumentTypeActiveListUseCase = async (
  category: string | undefined,
  repo: Pick<Repo, 'listActive'>,
  transaction: Transaction,
) => repo.listActive(category || undefined, transaction)

export const getEmployeeDocumentTypeUseCase = async (
  id: number,
  repo: Pick<Repo, 'getSingle'>,
  transaction: Transaction,
) => ensureExists(id, repo, transaction)

/** Unused types are deleted; types already used by employee documents are only deactivated */
export const employeeDocumentTypeDeleteUseCase = async (
  id: number,
  updatedBy: number | undefined,
  repo: Pick<Repo, 'getSingle' | 'countUsage' | 'delete' | 'edit'>,
  transaction: Transaction,
) => {
  await ensureExists(id, repo, transaction)
  const used = await repo.countUsage(id, transaction)
  if (used > 0) {
    await repo.edit(id, { is_active: 0, updated_by: updatedBy }, transaction)
    return { success: true, deactivated: true }
  }
  await repo.delete(id, transaction)
  return { success: true, deactivated: false }
}
