import { Op, Transaction } from 'sequelize'
import {
  PutApiV1EmpOtherDeductionsIdBody,
  PostApiV1EmpOtherDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { MySqlEmpOtherDeductionRepoPort } from '@/application/port/mysql/mySqlEmpOtherDeductionRepoPort'
import {
  SearchParams,
  TModelsArray,
  TModuleIncluded,
  TSort,
} from '@/domain/types/globalTypes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { mySqlEmpOtherDeductionDataRepository as empOtherDeductionData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpOtherDeductionDataRepository'
import { generateWhereClause } from 'test/utils/common'

export const deductionCreateUseCase = async (
  input: PostApiV1EmpOtherDeductionsBody,
  deductionRepo: Pick<MySqlEmpOtherDeductionRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
) => {
  const { employee_id, deductions, created_by } = input

  if (!deductions || deductions.length === 0) {
    return { success: false, message: 'At least one deduction must be provided' }
  }

  for (const deduction of deductions) {
    await deductionRepo.create(
      {
        employee_id,
        created_by,
        ...deduction,
      },
      transaction,
    )
  }

  return { success: true, message: 'Deductions added successfully' }
}

export const deductionEditUseCase = async (
  id: number,
  input: PutApiV1EmpOtherDeductionsIdBody,
  deductionRepo: Pick<MySqlEmpOtherDeductionRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  await deductionRepo.edit(id, input, transaction)
  return { success: true }
}

export const deductionListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  deductionRepo: Pick<MySqlEmpOtherDeductionRepoPort<Transaction>, 'list'>,
  transaction: Transaction,
  is_active: string,
  start_date: string,
  end_date: string,
) => {
  const whereClause: any = {
    [Op.and]: [],
  }
  const date_field = 'created_at'

  if (is_active !== '') {
    const isActiveCondition = {
      is_active: Number(is_active),
    }
    whereClause[Op.and].push(isActiveCondition)
  }

  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const updatedList: string[] = Object.keys(
    empOtherDeductionData.empOtherDeductions.getAttributes(),
  ).filter((column: string) => !removedColumnsFromList.includes(column))
  const models: TModelsArray[] = []
  let include: TModuleIncluded<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }
  const employeeNameWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.empName,
  )
  const employeeCodeWhereClause = generateWhereClause(
    'code',
    parsedSearch?.empCode,
  )
  include.push({
    model: empOtherDeductionData.employee,
    attributes: ['id', 'employee_name', 'code'],
    as: 'employee',
    ...(employeeNameWhereClause && {
      where: employeeNameWhereClause,
    }),
    ...(employeeCodeWhereClause && {
      where: employeeCodeWhereClause,
    }),
  })

  const result = await searchSortAndPaginate(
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
  return result
}

export const getSingleDeductionsUseCase = async (
  id: number,
  deductionRepo: Pick<
    MySqlEmpOtherDeductionRepoPort<Transaction>,
    'getSingleDeductions'
  >,
  transaction: Transaction,
) => {
  let include: TModuleIncluded<TModelsArray> = []
  include.push({
    model: empOtherDeductionData.employee,
    attributes: ['id', 'employee_name', 'code'],
    as: 'employee',
  })
  const data = await deductionRepo.getSingleDeductions(id, include, transaction)
  return data || 'Not found with this id'
}

export const getSingleEmployeeLeavesUseCase = async (
  emp_id: number,
  deductionRepo: Pick<
    MySqlEmpOtherDeductionRepoPort<Transaction>,
    'getSingleEmployeeLeaves'
  >,
  transaction: Transaction,
  start_date: string,
  end_date: string,
) => {
  const models: TModelsArray[] = []
  let include: TModuleIncluded<TModelsArray> = []

  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }
  const employee = await deductionRepo.getSingleEmployeeLeaves(
    emp_id,
    include,
    transaction,
    start_date,
    end_date,
  )

  return employee || 'Not found with this id'
}
