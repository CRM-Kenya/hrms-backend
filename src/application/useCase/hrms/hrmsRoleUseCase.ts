import { Op, Transaction } from 'sequelize'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TModelsArray, TWhereClause, TModuleIncluded, TSort } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsRolesBody,
  PutApiV1HrmsRolesIdBody,
} from '@/domain/types/models/api.schemas'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { HttpError } from '@/infrastructure/configs/commonDomains/httpError'
import { StatusCodes } from '@/infrastructure/configs/constants/statusCodes'
import { mySqlHrmsRoleRepoPort } from '@/application/port/mysql/hrms/mySqlHrmsRoleRepoPort'
import { mySqlAssignAdminHrmsAccessRepoPort } from '@/application/port/mysql/hrms/mySqlAssignAdminHrmsAccessRepoPort'
import { mySqlHrmsRoleDataRepository as hrmsRoleData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlHrmsRoleDataRepository'

const ensureUniqueRoleName = async (
  name: string,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'findByName'>,
  transaction: Transaction,
  excludeId?: number,
) => {
  const existing = await hrmsRoleRepo.findByName(name, transaction, excludeId)
  if (existing) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'HRMS role with this name already exists' },
      description: `HRMS role "${name}" already exists`,
    })
  }
}

const ensureRoleExists = async (
  id: number,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const role = await hrmsRoleRepo.getSingle(id, [], transaction)
  if (!role) {
    throw new HttpError({
      statusCode: StatusCodes.NOT_FOUND,
      message: { tag: 'HRMS role not found' },
      description: `HRMS role ${id} not found`,
    })
  }
  return role
}

export const hrmsRoleCreateUseCase = async (
  input: PostApiV1HrmsRolesBody,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'create' | 'findByName'>,
  transaction: Transaction,
) => {
  const name = input.name.trim()
  await ensureUniqueRoleName(name, hrmsRoleRepo, transaction)
  const role = await hrmsRoleRepo.create(
    {
      name,
      description: input.description ?? null,
      is_active: input.is_active ?? 1,
      created_by: input.created_by,
    },
    transaction,
  )
  return { success: true, id: role.id }
}

export const hrmsRoleEditUseCase = async (
  id: number,
  input: PutApiV1HrmsRolesIdBody,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'edit' | 'findByName' | 'getSingle'>,
  transaction: Transaction,
) => {
  await ensureRoleExists(id, hrmsRoleRepo, transaction)
  const data: PutApiV1HrmsRolesIdBody = { updated_by: input.updated_by }
  if (input.name !== undefined) {
    data.name = input.name.trim()
    await ensureUniqueRoleName(data.name, hrmsRoleRepo, transaction, id)
  }
  if (input.description !== undefined) data.description = input.description
  if (input.is_active !== undefined) data.is_active = input.is_active

  await hrmsRoleRepo.edit(id, data, transaction)
  return { success: true }
}

export const hrmsRoleListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: string,
  sortDirection: string,
  is_active: string,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'list'>,
  transaction: Transaction,
) => {
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const whereClause: TWhereClause = { [Op.and]: [] }
  if (is_active !== '' && is_active !== undefined) {
    whereClause[Op.and].push({ is_active: Number(is_active) })
  }

  const updatedList: string[] = Object.keys(hrmsRoleData.mHrmsRoles.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )
  const include: TModuleIncluded<TModelsArray> = []

  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    hrmsRoleRepo,
    transaction,
    include,
    '',
    '',
    '',
    whereClause,
  )
}

export const hrmsRoleActiveListUseCase = async (
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'listActive'>,
  transaction: Transaction,
) => {
  return hrmsRoleRepo.listActive(transaction)
}

export const getSingleHrmsRoleUseCase = async (
  id: number,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  return ensureRoleExists(id, hrmsRoleRepo, transaction)
}

export const hrmsRoleDeleteUseCase = async (
  id: number,
  hrmsRoleRepo: Pick<mySqlHrmsRoleRepoPort<Transaction>, 'delete' | 'getSingle'>,
  adminAccessRepo: Pick<mySqlAssignAdminHrmsAccessRepoPort<Transaction>, 'countByRole'>,
  transaction: Transaction,
) => {
  await ensureRoleExists(id, hrmsRoleRepo, transaction)
  const assignedCount = await adminAccessRepo.countByRole(id, transaction)
  if (assignedCount > 0) {
    throw new HttpError({
      statusCode: StatusCodes.CONFLICT,
      message: { tag: 'HRMS role is assigned to employees and cannot be deleted' },
      description: `HRMS role ${id} is assigned to ${assignedCount} employee(s)`,
    })
  }
  await hrmsRoleRepo.delete(id, transaction)
  return { success: true }
}
