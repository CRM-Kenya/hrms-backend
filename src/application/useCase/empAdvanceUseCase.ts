import {Op, Transaction } from "sequelize"
import {PutApiV1EmpAdvanceIdBody , PostApiV1EmpAdvanceBody } from "@/domain/types/models/api.schemas";
import { MySqlEmpAdvanceRepoPort } from "@/application/port/mysql/mySqlEmpAdvanceRepoPort"
import { SearchParams, TModelsArray, TModuleIncluded, TSort } from "@/domain/types/globalTypes"
import { removedColumnsFromList } from "@/infrastructure/configs/constants/commonConstant"
import { searchSortAndPaginate } from "@/application/utils/common/searchSortAndPaginate"
import { EmpAdvances } from "@/infrastructure/orm/sqlize/models/EmpAdvances";
import { Employee } from "@/infrastructure/orm/sqlize/models/Employee";
import { generateWhereClause } from "test/utils/common";

export const advanceCreateUseCase = async (
  input: PostApiV1EmpAdvanceBody,
  advanceRepo: Pick<MySqlEmpAdvanceRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
) => {
    const { employee_id, deductions, created_by } = input;

    if (!deductions || deductions.length === 0) {
      return { success: false, message: 'At least one deduction must be provided' }
    }
      for (const advance of deductions) {
    await advanceRepo.create(
      {
        employee_id,
        created_by,
        ...advance,
      },
      transaction
    );
  }
  
    return { success: true, message: "advances added successfully" };
  };

export const advanceEditUseCase = async (
  id: number,
  input: PutApiV1EmpAdvanceIdBody,
  advanceRepo: Pick<MySqlEmpAdvanceRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  await advanceRepo.edit(id, input, transaction)
  return { success: true }
}

export const advanceListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  advanceRepo: Pick<MySqlEmpAdvanceRepoPort<Transaction>, 'list'>,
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

  const updatedList: string[] = Object.keys(EmpAdvances.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )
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
    model: Employee,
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
    advanceRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
  return result
}

export const getSingleAdvancesUseCase = async (
  id: number,
  advanceRepo: Pick<MySqlEmpAdvanceRepoPort<Transaction>, 'getSingleAdvances'>,
  transaction: Transaction,
) => {
  let include: TModuleIncluded<TModelsArray> = []    
  include.push({
    model: Employee,
    attributes: ['id', 'employee_name', 'code'],
    as: 'employee'
  })
  const data = await advanceRepo.getSingleAdvances(id, include, transaction)
  return data || 'Not found with this id'
}