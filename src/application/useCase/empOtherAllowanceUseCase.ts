import {Op, Transaction } from "sequelize"
import {PutApiV1EmpOtherAllowanceIdBody , PostApiV1EmpOtherAllowanceBody } from "@/domain/types/models/api.schemas";
import { EmpOtherAllowance } from "@/infrastructure/orm/sqlize/models/EmpOtherAllowance";
import { MySqlEmpOtherAllowanceRepoPort } from "@/application/port/mysql/mySqlEmpOtherAllowanceRepoPort"
import { SearchParams, TModelsArray, TModuleIncluded, TSort } from "@/domain/types/globalTypes"
import { removedColumnsFromList } from "@/infrastructure/configs/constants/commonConstant"
import { searchSortAndPaginate } from "@/application/utils/common/searchSortAndPaginate"
import { Employee } from "@/infrastructure/orm/sqlize/models/Employee";
import { generateWhereClause } from "test/utils/common";

export const allowanceCreateUseCase = async (
  input: PostApiV1EmpOtherAllowanceBody,
  allowanceRepo: Pick<MySqlEmpOtherAllowanceRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
) => {
    const { employee_id, deductions, created_by } = input;

    if (!deductions || deductions.length === 0) {
      return { success: false, message: 'At least one deduction must be provided' }
    }
      for (const deduction of deductions) {
    await allowanceRepo.create(
      {
        employee_id,
        created_by,
        ...deduction,
      },
      transaction
    );
  }
  
    return { success: true, message: "allowances added successfully" };
  };

export const allowanceEditUseCase = async (
  id: number,
  input: PutApiV1EmpOtherAllowanceIdBody,
  allowanceRepo: Pick<MySqlEmpOtherAllowanceRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  await allowanceRepo.edit(id, input, transaction)
  return { success: true }
}

export const allowanceListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  allowanceRepo: Pick<MySqlEmpOtherAllowanceRepoPort<Transaction>, 'list'>,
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

  const updatedList: string[] = Object.keys(EmpOtherAllowance.getAttributes()).filter(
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
    allowanceRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
  return result
}

export const getSingleAllowancesUseCase = async (
  id: number,
  allowanceRepo: Pick<MySqlEmpOtherAllowanceRepoPort<Transaction>, 'getSingleAllowance'>,
  transaction: Transaction,
) => {
  let include: TModuleIncluded<TModelsArray> = []    
  include.push({
    model: Employee,
    attributes: ['id', 'employee_name', 'code'],
    as: 'employee'
  })
  const data = await allowanceRepo.getSingleAllowance(id, include, transaction)
  return data || 'Not found with this id'
}