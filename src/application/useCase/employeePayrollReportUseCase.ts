import { Op, Transaction } from 'sequelize'
import {
  SearchParams,
  TModelsArray,
  TModuleIncludedWithNested,
  TSort,
} from '@/domain/types/globalTypes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { generateWhereClause } from 'test/utils/common'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import { Currency } from '@/infrastructure/orm/sqlize/models/Currency'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import dayjs from 'dayjs'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { MySqlEmployeePayrollReportRepoPort } from '@/application/port/mysql/mySqlEmployeePayrollReportRepoPort'
import { payrollEmployeeJoinDateWhereClause } from '@/application/utils/common/payrollEmployeeWhere'

export const employeePayrollReportUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  reportRepo: Pick<
    MySqlEmployeePayrollReportRepoPort<Transaction>,
    'employeePayrollReport'
  >,
  transaction: Transaction,
  is_active: string,
  start_date: string,
  end_date: string,
  is_trainee: string,
  prorate_salary_to_period: boolean = false,
  user?: { employee_id: number; department?: number; designation?: number; jobRole?: number },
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
      traineeCondition = { code: { [Op.like]: 'T%' } }
    } else if (Number(is_trainee) === 0) {
      traineeCondition = { code: { [Op.notLike]: 'T%' } }
    }

    whereClause[Op.and].push(traineeCondition)
  }

  whereClause[Op.and].push(
    { code: { [Op.notLike]: 'F%' } },
    { code: { [Op.notLike]: 'SEG%' } },
    payrollEmployeeJoinDateWhereClause(start_date, end_date),
  )

  if (user && user.designation === 9 && user.employee_id !== 260) {
    const partnerEmployee = await Employee.findByPk(user.employee_id, {
      attributes: ['id', 'emp_doc_sponsor_id'],
      transaction,
    })
    if (partnerEmployee && partnerEmployee.emp_doc_sponsor_id) {
      whereClause[Op.and].push({
        emp_doc_sponsor_id: partnerEmployee.emp_doc_sponsor_id,
      })
    }
  }

  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const updatedList: string[] = Object.keys(Employee.getAttributes()).filter(
    (column: string) => !removedColumnsFromList.includes(column),
  )

  const models: TModelsArray[] = []

  let include: TModuleIncludedWithNested<TModelsArray> = []

  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }

  const effectiveMonth = dayjs(end_date).format('MMM-YYYY')

  const designationWhereClause = generateWhereClause(
    'name',
    parsedSearch?.empDesignation,
  )
  const departmentWhereClause = generateWhereClause(
    'name',
    parsedSearch?.empDepartment,
  )
  const organizationWhereClause = generateWhereClause(
    'name',
    parsedSearch?.empOrganization,
  )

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

  include.push(
    {
      model: EmpPayRoll,
      as: 'empPayRoll',
      attributes: ['id', 'payroll_run', 'verified', 'approved'],
      where: { effective_month: `${effectiveMonth}` },
      required: false,
    },
    {
      model: Designation,
      as: 'empDesignation',
      attributes: ['id', 'name'],
      ...(designationWhereClause && {
        where: designationWhereClause,
      }),
    },
    {
      model: Department,
      as: 'empDepartment',
      attributes: ['id', 'name'],
      ...(departmentWhereClause && {
        where: departmentWhereClause,
      }),
    },
    {
      model: Organization,
      as: 'empOrganization',
      attributes: ['id', 'name'],
      ...(organizationWhereClause && {
        where: organizationWhereClause,
      }),
    },
    {
      model: Employee_Salary_Details,
      as: 'salaryDetails',
      attributes: ['id', 'amount', 'allowance_id', 'currency_id'],
      include: [
        {
          model: Allowance,
          attributes: ['id', 'allowance', 'base_price'],
        },
      ],
      required: false,
    },
    {
      model: EmployeeBankDetails,
      as: 'bankDetails',
      attributes: [
        'id',
        'account_no',
        'emp_currency_id',
        'bank_id',
        'bank_branch_code',
        'bank_branch',
      ],
      include: [
        {
          model: Currency,
          attributes: ['id', 'currency_name'],
        },
        {
          model: MBanks,
          attributes: ['id', 'name', 'swift_code'],
        },
      ],
    },
  )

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
      reportRepo.employeePayrollReport({
        ...options,
        start_date: start_date ?? '',
        end_date: end_date ?? '',
        prorate_salary_to_period,
      }),
  )
  return result
}
