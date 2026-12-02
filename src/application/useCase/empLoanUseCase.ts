import { Op, Transaction } from 'sequelize'
import {
  PutApiV1EmpLoansIdBody,
  PostApiV1EmpLoansBody,
  PostApiV1EmpLoansBodyWardrobeLoanItem,
} from '@/domain/types/models/api.schemas'
import { EmpLoans } from '@/infrastructure/orm/sqlize/models/EmpLoans'
import { MySqlEmpLoanRepoPort } from '@/application/port/mysql/mySqlEmpLoanRepoPort'
import {
  SearchParams,
  TModelsArray,
  TModuleIncludedWithNested,
  TSort,
} from '@/domain/types/globalTypes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { generateWhereClause } from 'test/utils/common'

export const loansCreateUseCase = async (
  input: PostApiV1EmpLoansBody,
  loansRepo: Pick<
    MySqlEmpLoanRepoPort<Transaction>,
    'create' | 'createAdvanceDetails'
  >,
  transaction: Transaction,
) => {
  const { deductions, created_by } = input
  if (deductions && deductions.length > 0) {
    for (const deduction of deductions) {
      await loansRepo.create(
        {
          created_by,
          ...deduction,
        },
        transaction,
      )
    }
  }

  if (input.wardrobe_loan && input.wardrobe_loan.length > 0) {
    let advanceDetails: PostApiV1EmpLoansBodyWardrobeLoanItem[] =
      input.wardrobe_loan || []

    if (created_by !== undefined) {
      await loansRepo.createAdvanceDetails(
        advanceDetails,
        created_by,
        transaction,
      )
    } else {
      return {
        success: false,
        message: 'created_by is required but was undefined.',
      }
    }
  }

  return { success: true, message: 'Loans added successfully' }
}

export const loansEditUseCase = async (
  id: number,
  input: PutApiV1EmpLoansIdBody,
  loansRepo: Pick<MySqlEmpLoanRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  await loansRepo.edit(id, input, transaction)
  return { success: true }
}

export const loansListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  loansRepo: Pick<MySqlEmpLoanRepoPort<Transaction>, 'list'>,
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

  const updatedList: string[] = Object.keys(EmpLoans.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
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
  const organizationWhereClause = generateWhereClause(
    'name',
    parsedSearch?.empOrganization,
  )
  const employeeWhereParts = [
    employeeNameWhereClause,
    employeeCodeWhereClause,
  ].filter(Boolean)
  include.push({
    model: Employee,
    attributes: ['id', 'employee_name', 'code', 'emp_doc_sponsor_id'],
    as: 'employee',
    required: !!(employeeWhereParts.length || organizationWhereClause),
    include: [
      {
        model: Organization,
        as: 'empOrganization',
        attributes: ['id', 'name'],
        required: !!organizationWhereClause,
        ...(organizationWhereClause && { where: organizationWhereClause }),
      },
    ],
    ...(employeeWhereParts.length && {
      where: { [Op.and]: employeeWhereParts },
    }),
  })

  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    loansRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
  return result
}

export const getSingleLoansUseCase = async (
  id: number,
  loansRepo: Pick<MySqlEmpLoanRepoPort<Transaction>, 'getSingleLoans'>,
  transaction: Transaction,
) => {
  let include: TModuleIncludedWithNested<TModelsArray> = []
  include.push({
    model: Employee,
    attributes: ['id', 'employee_name', 'code', 'emp_doc_sponsor_id'],
    as: 'employee',
    include: [
      {
        model: Organization,
        as: 'empOrganization',
        attributes: ['id', 'name'],
        required: false,
      },
    ],
  })
  const data = await loansRepo.getSingleLoans(id, include, transaction)
  return data || 'Not found with this id'
}
