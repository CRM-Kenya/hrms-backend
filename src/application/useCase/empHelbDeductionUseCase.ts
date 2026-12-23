import { Op, Transaction } from 'sequelize'
import {
  PutApiV1EmpHelbDeductionsIdBody,
  PostApiV1EmpHelbDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { MySqlEmpHelbDeductionRepoPort } from '@/application/port/mysql/mySqlEmpHelbDeductionRepoPort'
import {
  SearchParams,
  TModelsArray,
  TModuleIncluded,
  TSort,
} from '@/domain/types/globalTypes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { mySqlEmpHelbDeductionDataRepository as empHelbDeductionData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpHelbDeductionDataRepository'
import { generateWhereClause } from 'test/utils/common'

export const empHelbDeductionCreateUseCase = async (
  input: PostApiV1EmpHelbDeductionsBody,
  deductionRepo: Pick<MySqlEmpHelbDeductionRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
) => {
  const { employee_ids, created_by, ...rest } = input
  if (!employee_ids || employee_ids.length === 0) {
    return { success: false, message: 'At least one employee must be provided' }
  }
  for (const employee_id of employee_ids) {
    await deductionRepo.create(
      { employee_id, created_by, ...rest },
      transaction,
    )
  }
  return { success: true, message: 'Deductions added successfully' }
}

export const empHelbDeductionEditUseCase = async (
  id: number,
  input: PutApiV1EmpHelbDeductionsIdBody,
  deductionRepo: Pick<MySqlEmpHelbDeductionRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  await deductionRepo.edit(id, input, transaction)
  return { success: true }
}

export const empHelbDeductionListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  deductionRepo: Pick<MySqlEmpHelbDeductionRepoPort<Transaction>, 'list'>,
  transaction: Transaction,
  is_active: string,
  start_date: string,
  end_date: string,
) => {
  const whereClause: any = { [Op.and]: [] }
  const date_field = 'created_at'
  if (is_active !== '') {
    whereClause[Op.and].push({ is_active: Number(is_active) })
  }
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  if (searchQueryByColumn) parsedSearch = JSON.parse(searchQueryByColumn as string)
  if (sortDirection) multipleSort = JSON.parse(sortDirection)
  const updatedList = Object.keys(empHelbDeductionData.empHelbDeductions.getAttributes()).filter(
    (c) => !removedColumnsFromList.includes(c),
  )
  const employeeNameWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.empName,
  )
  const employeeCodeWhereClause = generateWhereClause(
    'code',
    parsedSearch?.empCode,
  )
  const include: TModuleIncluded<TModelsArray> = [
    {
      model: empHelbDeductionData.employee,
      attributes: ['id', 'employee_name', 'code'],
      as: 'employee',
      ...(employeeNameWhereClause && { where: employeeNameWhereClause }),
      ...(employeeCodeWhereClause && { where: employeeCodeWhereClause }),
    },
  ]
  return searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    deductionRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
}

export const getSingleEmpHelbDeductionUseCase = async (
  id: number,
  deductionRepo: Pick<MySqlEmpHelbDeductionRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const include: TModuleIncluded<TModelsArray> = [
    {
      model: empHelbDeductionData.employee,
      attributes: ['id', 'employee_name', 'code'],
      as: 'employee',
    },
  ]
  const data = await deductionRepo.getSingle(id, include, transaction)
  return data || 'Not found with this id'
}
