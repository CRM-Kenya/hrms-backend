import { Op, Transaction } from 'sequelize'
import {
  PutApiV1EmpPayrollTimesheetIdBody,
  PostApiV1EmpPayrollTimesheetBody,
} from '@/domain/types/models/api.schemas'
import { MySqlEmpPayRollTimeSheetRepoPort } from '@/application/port/mysql/mySqlEmpPayRollTimeSheetRepoPort'
import { mySqlEmpPayRollTimeSheetDataRepository as empPayRollTimeSheetData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpPayRollTimeSheetDataRepository'
import {
  SearchParams,
  TModelsArray,
  TModuleIncluded,
  TModuleIncludedWithNested,
  TSort,
} from '@/domain/types/globalTypes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { generateWhereClause } from 'test/utils/common'
import dayjs from 'dayjs'

export const payRollTimeSheetCreateUseCase = async (
  input: PostApiV1EmpPayrollTimesheetBody,
  payRollRepo: Pick<MySqlEmpPayRollTimeSheetRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
) => {
  const { deductions, created_by } = input

  if (!deductions || deductions.length === 0) {
    return {
      success: false,
      message: 'At least one deduction must be provided',
    }
  }

  const effectiveMonth = deductions[0]?.effective_month
  const employeeIdsFromInput = deductions
    .map((d) => d.employee_id)
    .filter((id) => id != null)

  if (employeeIdsFromInput.length === 0) {
    return {
      success: false,
      message: 'No valid employee IDs found in deductions',
    }
  }

  // Step 1: Find which employees already have payroll entries for the given month
  const existingEntries = await empPayRollTimeSheetData.empPayrollTimeSheet.findAll({
    where: {
      is_active: 1,
      effective_month: effectiveMonth,
      employee_id: employeeIdsFromInput, // Check only for these employees
    },
    attributes: ['employee_id'],
  })

  const employeeIdsToDelete = existingEntries.map((entry) => entry.employee_id)

  if (employeeIdsToDelete.length > 0) {
    // Step 2: Delete only those entries for employees whose payroll already exists
    await empPayRollTimeSheetData.empPayrollTimeSheet.destroy({
      where: {
        is_active: 1,
        effective_month: effectiveMonth,
        employee_id: employeeIdsToDelete,
      },
      transaction,
    })
  }

  // Step 3: Insert new entries
  for (const payRoll of deductions) {
    await payRollRepo.create(
      {
        created_by,
        ...payRoll,
      },
      transaction,
    )
  }

  return { success: true, message: 'Employee TimeSheet added successfully' }
}

export const payRollTimeSheetEditUseCase = async (
  id: number,
  input: PutApiV1EmpPayrollTimesheetIdBody,
  payRollRepo: Pick<MySqlEmpPayRollTimeSheetRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  await payRollRepo.edit(id, input, transaction)
  return { success: true }
}

export const payRollTimeSheetListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  payRollRepo: Pick<MySqlEmpPayRollTimeSheetRepoPort<Transaction>, 'list'>,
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
    empPayRollTimeSheetData.empPayrollTimeSheet.getAttributes(),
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
  include.push({
    model: empPayRollTimeSheetData.employee,
    attributes: ['id', 'employee_name', 'code'],
    as: 'employee',
    ...(employeeNameWhereClause && {
      where: employeeNameWhereClause,
    }),
  })

  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    payRollRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
  return result
}

export const getSinglePayRollTimeSheetUseCase = async (
  id: number,
  payRollRepo: Pick<
    MySqlEmpPayRollTimeSheetRepoPort<Transaction>,
    'getSinglePayRollTimeSheet'
  >,
  transaction: Transaction,
) => {
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }
  include.push({
    model: empPayRollTimeSheetData.employee,
    attributes: [
      'id',
      'employee_name',
      'code',
      'emp_join_date',
      'emp_designation_id',
      'emp_department_id',
      'emp_doc_sponsor_id',
      'emp_payment_method',
    ],
    as: 'employee',
    include: [
      {
        model: empPayRollTimeSheetData.designation,
        as: 'empDesignation',
        attributes: ['id', 'name'],
      },
      {
        model: empPayRollTimeSheetData.department,
        as: 'empDepartment',
        attributes: ['id', 'name'],
      },
      {
        model: empPayRollTimeSheetData.organization,
        as: 'empOrganization',
        attributes: { exclude: ['created_at'] },
        include: [
          {
            model: empPayRollTimeSheetData.organization_Bank_Details,
            attributes: { exclude: ['organization_id'] },
          },
          {
            model: empPayRollTimeSheetData.mCity,
            attributes: ['id', 'name'],
          },
          {
            model: empPayRollTimeSheetData.mState,
            attributes: ['id', 'name'],
          },
          {
            model: empPayRollTimeSheetData.mCountries,
            attributes: ['id', 'name'],
          },
        ],
      },
      {
        model: empPayRollTimeSheetData.employee_Salary_Details,
        as: 'salaryDetails',
        attributes: ['id', 'amount', 'allowance_id'],
        include: [
          {
            model: empPayRollTimeSheetData.allowance,
            as: 'allowance',
            attributes: ['id', 'allowance', 'base_price'],
          },
        ],
      },
    ],
  })

  const data = await payRollRepo.getSinglePayRollTimeSheet(
    id,
    include,
    transaction,
  )
  return data || 'Not found with this id'
}

export const employeePayrollTimeSheetUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  reportRepo: Pick<
    MySqlEmpPayRollTimeSheetRepoPort<Transaction>,
    'employeePayrollTimeSheetReport'
  >,
  transaction: Transaction,
  is_active: string,
  start_date: string,
  end_date: string,
  is_trainee: string,
) => {
  const whereClause: any = {
    [Op.and]: [],
  }
  if (is_active !== '') {
    const isActiveCondition = {
      is_active: Number(is_active),
    }
    whereClause[Op.and].push(isActiveCondition)
  }

  if (is_trainee !== '') {
    let traineeCondition = {}

    if (Number(is_trainee) === 1) {
      // Trainee → code starts with 'T'
      traineeCondition = { code: { [Op.like]: 'T%' } }
    } else if (Number(is_trainee) === 0) {
      // Non-trainee → code does NOT start with 'T'
      traineeCondition = { code: { [Op.notLike]: 'T%' } }
    }

    whereClause[Op.and].push(traineeCondition)
  }
  whereClause[Op.and].push({
    [Op.and]: [
      { code: { [Op.notLike]: 'F%' } },
      { code: { [Op.notLike]: 'SEG%' } },
    ],
  }) //Exclude Fortius Employee
  whereClause[Op.and].push({ emp_join_date: { [Op.lte]: end_date } })

  //const date_field = 'created_at'

  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const updatedList: string[] = Object.keys(empPayRollTimeSheetData.employee.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )

  const models: TModelsArray[] = []

  let include: TModuleIncludedWithNested<TModelsArray> = []

  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }

  const effectiveMonth = dayjs(end_date).format('MMM-YYYY')

  if (parsedSearch?.id) {
    whereClause[Op.and].push({
      id: { [Op.eq]: parsedSearch.id },
    })
  }

  if (parsedSearch?.emp_designation) {
    whereClause[Op.and].push({
      emp_designation_id: { [Op.eq]: parsedSearch.emp_designation },
    })
  }

  if (parsedSearch?.emp_department_id) {
    whereClause[Op.and].push({
      emp_department_id: { [Op.eq]: parsedSearch.emp_department_id },
    })
  }

  include.push({
    model: empPayRollTimeSheetData.empPayrollTimeSheet,
    as: 'empTimeSheet',
    attributes: ['id', 'is_full_approved', 'is_active'],
    where: { effective_month: `${effectiveMonth}` },
    required: false,
  })

  let date_field = ''
  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    reportRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
    (options: {}) =>
      reportRepo.employeePayrollTimeSheetReport({
        ...options,
        start_date: start_date ?? '',
        end_date: end_date ?? '',
      }),
  )
  return result
}

export const getRunSinglePayRollTimeSheetUseCase = async (
  effective_month: string,
  payRollRepo: Pick<
    MySqlEmpPayRollTimeSheetRepoPort<Transaction>,
    'getRunSinglePayRollTimeSheet'
  >,
  transaction: Transaction,
) => {
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }
  const data = await payRollRepo.getRunSinglePayRollTimeSheet(
    effective_month,
    include,
    transaction,
  )

  if (data) {
    return { success: true, message: 'TimeSheet Added' }
  } else {
    return { success: false, message: 'TimeSheet Not Added' }
  }
}
