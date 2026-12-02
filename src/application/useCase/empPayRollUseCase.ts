import { Op, Transaction } from 'sequelize'
import {
  PutApiV1EmpPayrollIdBody,
  PostApiV1EmpPayrollBody,
  PutApiV1EmpPayrollBulkEditBody,
  PostApiV1NotificationsBody,
} from '@/domain/types/models/api.schemas'
import { MySqlEmpPayRollRepoPort } from '@/application/port/mysql/mySqlEmpPayRollRepoPort'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import {
  SearchParams,
  TModelsArray,
  TModuleIncluded,
  TModuleIncludedWithNested,
  TSort,
} from '@/domain/types/globalTypes'
import { removedColumnsFromList } from '@/infrastructure/configs/constants/commonConstant'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { Organization_Bank_Details } from '@/infrastructure/orm/sqlize/models/Organization_Bank_Details'
import { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import { generateWhereClause } from 'test/utils/common'
import { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import { notFoundError } from './hrms/employeeCommon'
import { mySqlNotificationTemplatesRepoPort } from '../port/mysql/mySqlNotificationTemplatesRepoPort'
import { MySqlNotificationsRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationsRepository'
import { MySqlRulesRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlRulesRepository'
import { MySqlEmployeeRepoPort } from '../port/mysql/mySqlEmployeeReferenceRepoPort'
import { FRONT_ENDPOINT } from '../utils/common/moduleConst'
import { notificationCreateUseCase } from './notificationsUseCase'
import { EmpLoans } from '@/infrastructure/orm/sqlize/models/EmpLoans'
import { EmpAdvances } from '@/infrastructure/orm/sqlize/models/EmpAdvances'
import { EmpOtherAllowance } from '@/infrastructure/orm/sqlize/models/EmpOtherAllowance'
import { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'
import { buildPayslipViewModel } from '../utils/common/buildPayslipViewModel'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'

dayjs.extend(customParseFormat)

export const payRollCreateUseCase = async (
  input: PostApiV1EmpPayrollBody,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'create'>,
  transaction: Transaction,
  employeeRepo: Pick<MySqlEmployeeRepoPort<Transaction>, 'getEmployeeName'>,
  notificationRepo: Pick<
    mySqlNotificationTemplatesRepoPort<Transaction>,
    'getTemplate'
  >,
) => {
  const { deductions, created_by } = input

  if (!deductions || deductions.length === 0) {
    return {
      success: false,
      message: 'At least one deduction must be provided',
    }
  }
  const data = await EmpPayRoll.findOne({
    where: {
      payroll_run: 0,
      effective_month: deductions[0]?.effective_month,
    },
  })

  if (data) {
    await EmpPayRoll.destroy({
      where: {
        payroll_run: 0,
        effective_month: deductions[0]?.effective_month,
      },
    })
  }

  const employeeIds = [
    ...new Set(
      deductions
        .map((d) => d.employee_id)
        .filter((id): id is number => id != null && !Number.isNaN(Number(id))),
    ),
  ]

  const employees =
    employeeIds.length > 0
      ? await Employee.findAll({
        where: { id: { [Op.in]: employeeIds } },
        include: [
          {
            model: Employee_Salary_Details,
            as: 'salaryDetails',
            attributes: ['id', 'amount', 'allowance_id'],
            include: [
              {
                model: Allowance,
                as: 'allowance',
                attributes: ['id', 'allowance'],
              },
            ],
            required: false,
          },
        ],
        transaction,
      })
      : []

  const empById = new Map(employees.map((e) => [e.id, e]))

  for (const payRoll of deductions) {
    const employee = payRoll.employee_id
      ? empById.get(Number(payRoll.employee_id))
      : undefined
    const sponsorId = employee?.emp_doc_sponsor_id ?? undefined
    const designationId = employee?.emp_designation_id ?? undefined
    const departmentId = employee?.emp_department_id ?? undefined
    const employeeCode = employee?.code ?? undefined

    await payRollRepo.create(
      {
        created_by,
        ...payRoll,
        emp_code: employeeCode,
        designation_id: designationId,
        department_id: departmentId,
        sponsor_id: sponsorId,
      },
      transaction,
    )
  }

  await Promise.all([
    EmpLoans.update(
      { is_active: 0 },
      {
        where: { effective_month: deductions[0]?.effective_month },
        transaction,
      },
    ),
    EmpAdvances.update(
      { is_active: 0 },
      {
        where: { effective_month: deductions[0]?.effective_month },
        transaction,
      },
    ),
    EmpOtherAllowance.update(
      { is_active: 0 },
      {
        where: { effective_month: deductions[0]?.effective_month },
        transaction,
      },
    ),
    EmpOtherDeductions.update(
      { is_active: 0 },
      {
        where: { effective_month: deductions[0]?.effective_month },
        transaction,
      },
    ),
  ])
  const template = await notificationRepo.getTemplate(
    90,
    'create',
    transaction,
    null,
  )
  const employeeName = await employeeRepo.getEmployeeName(
    input.created_by!,
    transaction,
  )

  const teamMemberIds = await Employee.findAll({
    where: { emp_department_id: 8 },
    attributes: ['id'],
  })
  const teamMemberIdsArray = teamMemberIds.map((emp: { id: number }) => emp.id)

  const newMessage = template?.template
    ? template.template
      .replace('#UserName', employeeName?.employee_name || '')
      .replace('#month', deductions[0]?.effective_month || '')
    : ''

  const notificationInput: PostApiV1NotificationsBody = {
    template_id: template.id,
    team_member: teamMemberIdsArray,
    created_by: input.created_by,
    module_url: `${FRONT_ENDPOINT}/hr/payroll`,
    header_message: `PayRoll Run for ${deductions[0]?.effective_month} `,
    message: newMessage,
    status: 'Pending',
    is_active: 1,
  }

  await notificationCreateUseCase(
    notificationInput,
    MySqlNotificationsRepository,
    transaction,
    MySqlRulesRepository,
  )
  return { success: true, message: 'PayRolls added successfully' }
}

export const payRollEditUseCase = async (
  id: number,
  input: PutApiV1EmpPayrollIdBody,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'edit'>,
  transaction: Transaction,
) => {
  const payload: PutApiV1EmpPayrollIdBody = { ...input }

  if (payload.employee_id) {
    const employee = await Employee.findByPk(payload.employee_id, {
      attributes: [
        'id',
        'code',
        'emp_designation_id',
        'emp_department_id',
        'emp_doc_sponsor_id',
      ],
      transaction,
    })
    payload.emp_code = employee?.code ?? undefined
    payload.designation_id = employee?.emp_designation_id ?? undefined
    payload.department_id = employee?.emp_department_id ?? undefined
    payload.sponsor_id = employee?.emp_doc_sponsor_id ?? undefined
  }

  await payRollRepo.edit(id, payload, transaction)
  return { success: true }
}

export const payRollListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'list'>,
  transaction: Transaction,
  is_active: string,
  start_date: string,
  end_date: string,
  user?: { employee_id: number; department?: number; designation?: number; jobRole?: number },
) => {
  const whereClause: any = {
    [Op.and]: [],
  }
  const date_field = 'created_at'

  if (user && user.designation === 9 && user.employee_id !== 260) {
    const partnerEmployee = await Employee.findByPk(user.employee_id, {
      attributes: ['id', 'emp_doc_sponsor_id'],
      transaction,
    })
    if (partnerEmployee && partnerEmployee.emp_doc_sponsor_id) {
      whereClause[Op.and].push({
        sponsor_id: partnerEmployee.emp_doc_sponsor_id,
      })
    }
  }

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

  const updatedList: string[] = Object.keys(EmpPayRoll.getAttributes()).filter(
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
    attributes: ['id', 'employee_name', 'code', 'emp_doc_sponsor_id'],
    as: 'employee',
    ...(employeeNameWhereClause && {
      where: employeeNameWhereClause,
    }),
    ...(employeeCodeWhereClause && {
      where: employeeCodeWhereClause,
    }),
  })

  const sponsorIdsRaw = parsedSearch?.sponsor_id ?? parsedSearch?.emp_doc_sponsor_id
  if (sponsorIdsRaw !== undefined && sponsorIdsRaw !== null && sponsorIdsRaw !== '') {
    const sponsorIds = Array.isArray(sponsorIdsRaw)
      ? sponsorIdsRaw
        .map((id) => Number(id))
        .filter((id) => !Number.isNaN(id))
      : [Number(sponsorIdsRaw)].filter((id) => !Number.isNaN(id))

    if (sponsorIds.length > 0) {
      whereClause[Op.and].push({
        sponsor_id: {
          [sponsorIds.length > 1 ? Op.in : Op.eq]:
            sponsorIds.length > 1 ? sponsorIds : sponsorIds[0],
        },
      })
    }
  }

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

export const getSinglePayRollsUseCase = async (
  id: number,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'getSinglePayRolls'>,
  transaction: Transaction,
) => {
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }

  const data = await payRollRepo.getSinglePayRolls(id, transaction)

  if (!data) return 'Not found with this id'

  const plain = data.get({ plain: true }) as Record<string, unknown>
  return {
    ...plain,
    payslip_view: buildPayslipViewModel(data),
  }
}

export const bulkPayRollsUpdateUseCase = async (
  input: PutApiV1EmpPayrollBulkEditBody,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'bulkUpdateStatus'>,
  transaction: Transaction,
  notificationRepo: Pick<
    mySqlNotificationTemplatesRepoPort<Transaction>,
    'getTemplate'
  >,
  user?: { employee_id: number; department?: number; designation?: number; jobRole?: number },
) => {
  if (user) {
    const isHrDirector = user.department === 8 && user.designation === 6 && user.jobRole === 25;
    const isPartner = user.designation === 9;

    if (isHrDirector) {
      if (input.approved !== undefined) {
        return { success: false, message: 'HR Director is not authorized to approve payroll.' }
      }
    } else if (isPartner) {
      if (input.verified !== undefined) {
        return { success: false, message: 'Partners are not authorized to verify payroll.' }
      }

      if (user.employee_id !== 260) {
        const partnerEmployee = await Employee.findByPk(user.employee_id, {
          attributes: ['id', 'emp_doc_sponsor_id'],
          transaction,
        })
        if (partnerEmployee && partnerEmployee.emp_doc_sponsor_id) {
          const unauthorizedRecords = await EmpPayRoll.findAll({
            where: {
              id: { [Op.in]: input.ids },
              sponsor_id: { [Op.ne]: partnerEmployee.emp_doc_sponsor_id }
            },
            transaction
          })
          if (unauthorizedRecords.length > 0) {
            return { success: false, message: 'You are only authorized to update payroll records for your organization.' }
          }
        }
      }

      if (input.approved === 1) {
        const unverifiedRecords = await EmpPayRoll.findAll({
          where: {
            id: { [Op.in]: input.ids },
            verified: { [Op.ne]: 1 }
          },
          transaction
        })
        if (unverifiedRecords.length > 0) {
          return { success: false, message: 'Cannot approve payroll records that are not verified by HR Director.' }
        }
      }
    } else {
      if (input.verified !== undefined || input.approved !== undefined) {
        return { success: false, message: 'You are not authorized to verify or approve payroll.' }
      }
    }
  }

  await payRollRepo.bulkUpdateStatus(input, transaction)

  if (input.verified === 1) {
    const template = await NotificationTemplates.findOne({
      where: { id: 40 },
      transaction,
    })

    if (!template) {
      return { success: false, message: 'Notification template ID 40 not found' }
    }

    const partners = await Employee.findAll({
      where: { is_active: 1, emp_designation_id: { [Op.in]: [9] } },
      attributes: ['id'],
      raw: true,
    })
    const teamMemberIdsArray = partners.map((emp: { id: number }) => emp.id)
    const effectiveMonth = dayjs(Date.now()).format('MMM-YYYY')

    const verifier = input.updated_by
      ? await Employee.findByPk(input.updated_by, {
          attributes: ['employee_name'],
          transaction,
        })
      : null
    const verifierName = verifier?.employee_name || ''

    const newMessage = template?.template
      ? template.template
          .replace('#month', effectiveMonth)
          .replace('#verifyBy', verifierName)
      : ''

    const notificationInput: PostApiV1NotificationsBody = {
      template_id: template.id,
      team_member: teamMemberIdsArray,
      created_by: input.updated_by,
      module_url: `${FRONT_ENDPOINT}/hr/payroll`,
      header_message: template.header_message,
      message: newMessage,
      status: 'Pending',
      is_active: 1,
    }

    await notificationCreateUseCase(
      notificationInput,
      MySqlNotificationsRepository,
      transaction,
      MySqlRulesRepository,
    )
  }
  return { success: true }
}

export const payrollEmployeesMinimalListUseCase = async (
  startDate: string,
  endDate: string,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'getAll'>,
  transaction: Transaction,
  isActive?: number,
) => {
  const rows = await payRollRepo.getAll(
    startDate,
    endDate,
    transaction,
    isActive !== undefined && !Number.isNaN(isActive) ? isActive : undefined,
  )
  const mapped = rows.map((e) => {
    const dv = e.get({ plain: true }) as {
      id: number
      code?: string
      employee_name?: string
      emp_comm_business_email?: string
      empDesignation?: { id?: number; name?: string }
      empDepartment?: { id?: number; name?: string }
    }
    return {
      id: dv.id,
      code: dv.code,
      name: dv.employee_name,
      business_email: dv.emp_comm_business_email ?? null,
      designation: dv.empDesignation?.name ?? null,
      department: dv.empDepartment?.name ?? null,
    }
  })
  return { rows: mapped, count: mapped.length }
}

export const getRunSinglePayRollsUseCase = async (
  effective_month: string,
  payRollRepo: Pick<
    MySqlEmpPayRollRepoPort<Transaction>,
    'getRunSinglePayRoll'
  >,
  transaction: Transaction,
) => {
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }
  const data = await payRollRepo.getRunSinglePayRoll(
    effective_month,
    include,
    transaction,
  )

  if (data) {
    return { success: true, message: 'PayRolls Added' }
  } else {
    return { success: false, message: 'PayRolls Not Added' }
  }
}

const payslipMonth = (row: EmpPayRoll) => dayjs(`01-${row.effective_month}`, 'DD-MMM-YYYY')

/** GET /emp-payroll/my: released payslips of the logged-in employee, latest month first */
export const getMyPayslipsUseCase = async (
  employeeId: number,
  year: number | undefined,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'getEmployeePayslips'>,
  transaction: Transaction,
) => {
  const rows = await payRollRepo.getEmployeePayslips(employeeId, year, transaction)
  return rows.sort((a, b) => payslipMonth(b).valueOf() - payslipMonth(a).valueOf())
}

/** GET /emp-payroll/my/:id: one released payslip, only when it belongs to the logged-in employee */
export const getMyPayslipUseCase = async (
  id: number,
  employeeId: number,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'getSinglePayRolls'>,
  transaction: Transaction,
) => {
  const data = await payRollRepo.getSinglePayRolls(id, transaction)
  if (!data || Number(data.employee_id) !== employeeId || Number(data.payroll_run) !== 1) throw notFoundError('Payslip', id)
  return { ...(data.get({ plain: true }) as Record<string, unknown>), payslip_view: buildPayslipViewModel(data) }
}

export const getUserPayRollsUseCase = async (
  id: number,
  payRollRepo: Pick<MySqlEmpPayRollRepoPort<Transaction>, 'getUserPayRolls'>,
  transaction: Transaction,
  start_date: string,
  end_date: string,
) => {
  const models: TModelsArray[] = []
  let include: TModuleIncludedWithNested<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }

  include.push({
    model: Employee,
    attributes: [
      'id',
      'employee_name',
      'code',
      'emp_join_date',
      'emp_payment_method',
      'kra_pin',
      'shif',
      'nssf',
      'pension_number',
    ],
    as: 'employee',
    include: [
      {
        model: Designation,
        as: 'empDesignation',
        attributes: ['id', 'name'],
      },
      {
        model: Department,
        as: 'empDepartment',
        attributes: ['id', 'name'],
      },
      {
        model: Organization,
        as: 'empOrganization',
        attributes: { exclude: ['created_at'] },
        include: [
          {
            model: Organization_Bank_Details,
            attributes: { exclude: ['organization_id'] },
          },
          {
            model: MCity,
            attributes: ['id', 'name'],
          },
          {
            model: MState,
            attributes: ['id', 'name'],
          },
          {
            model: MCountries,
            attributes: ['id', 'name', 'std_code'],
          },
        ],
      },
      {
        model: EmployeeBankDetails,
        as: 'bankDetails',
        attributes: ['id', 'account_no', 'bank_branch', 'bank_branch_code'],
        include: [
          {
            model: MBanks,
            as: 'banks',
            attributes: ['id', 'name', 'code', 'swift_code'],
          },
        ],
      },
      {
        model: Employee_Salary_Details,
        as: 'salaryDetails',
        attributes: ['id', 'amount', 'allowance_id'],
        include: [
          {
            model: Allowance,
            as: 'allowance',
            attributes: ['id', 'allowance'],
          },
        ],
      },
    ],
  })

  const data = await payRollRepo.getUserPayRolls(
    id,
    include,
    transaction,
    start_date,
    end_date,
  )
  if (!data) return 'Not found with this id'

  return data.map((row) => {
    const plain = row.get({ plain: true }) as Record<string, unknown>
    return {
      ...plain,
      payslip_view: buildPayslipViewModel(row),
    }
  })
}
