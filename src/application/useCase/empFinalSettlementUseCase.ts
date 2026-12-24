import {
  PostApiV1FinalSettlementBody,
  PostApiV1FinalSettlementBodyAllowancesItem,
  PostApiV1FinalSettlementBodyRecruitmentExpensesItem,
  PostApiV1NotificationsBody,
  PutApiV1FinalSettlementIdBody,
} from '@/domain/types/models/api.schemas'
import { MySqlEmpFinalSettlementRepoPort } from '../port/mysql/mySqlEmpFinalSettlementRepoPort'
import { Op, Transaction } from 'sequelize'
import {
  SearchParams,
  TModelsArray,
  TModuleIncludedWithExcluded,
  TSort,
} from '@/domain/types/globalTypes'
import { mySqlEmpFinalSettlementDataRepository as empFinalSettlementData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlEmpFinalSettlementDataRepository'
import { searchSortAndPaginate } from '../utils/common/searchSortAndPaginate'
import { generateWhereClause } from 'test/utils/common'
import { FRONT_ENDPOINT } from '../utils/common/moduleConst'
import { MySqlEmployeeRepoPort } from '../port/mysql/mySqlEmployeeReferenceRepoPort'
import { notificationCreateUseCase } from './notificationsUseCase'
import { MySqlNotificationsRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationsRepository'
import { MySqlRulesRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlRulesRepository'
import { employeePayrollReportUseCase } from './employeePayrollReportUseCase'
import { MySqlEmployeePayrollReportRepoPort } from '../port/mysql/mySqlEmployeePayrollReportRepoPort'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import {
  computeKenyaHousingLevyFromBasic,
  computeKenyaNssfEmployeeTiersMonthly,
  computeKenyaPayeMonthly,
  computeKenyaShifFromBasic,
  EMP_PAYROLL_NITA_DEFAULT,
  DEFAULT_NSSF_RATE,
} from '../utils/common/kenyaPayrollDeductions'

dayjs.extend(customParseFormat)

export type FinalSettlementCalculationInput = {
  employee_id: number
  resignation_date: string
  notice_period_days: number
  expected_last_working_day: string
  actual_last_working_day: string
  leave_accrual: number
  leave_days_utilised: number
  working_days_month: number
}

const money = (value: number) => Math.round(value * 100) / 100
const numberValue = (value: unknown) => Number(value ?? 0) || 0
const nullableId = (value: unknown) => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}
const wholeShilling = (value: number) => Math.round(value)
const FINAL_SETTLEMENT_LEAVE_ENTITLEMENT_PER_YEAR = 21
const FINAL_SETTLEMENT_MONTHLY_LEAVE_ACCRUAL =
  FINAL_SETTLEMENT_LEAVE_ENTITLEMENT_PER_YEAR / 12

const plainRow = (row: unknown): Record<string, unknown> => {
  const model = row as {
    get?: (options: { plain: boolean }) => Record<string, unknown>
    dataValues?: Record<string, unknown>
  }
  if (typeof model.get === 'function') return model.get({ plain: true })
  return model.dataValues ?? (row as Record<string, unknown>)
}

const formatMoneyString = (value: unknown) => String(money(numberValue(value)))

const parseEffectiveMonth = (value: unknown) => {
  const raw = String(value ?? '').trim()
  if (!raw) return null
  const parsed = dayjs(raw, ['MMM-YYYY', 'MMM-YY', 'YYYY-MM', 'YYYY-MM-DD'], true)
  return parsed.isValid() ? parsed.startOf('month') : null
}

const getLatestStaffWelfareFund = async (
  settlementEffectiveMonth: string,
  transaction: Transaction,
) => {
  const settlementMonth = parseEffectiveMonth(settlementEffectiveMonth)
  const rows = await empFinalSettlementData.staffWelfareFund.findAll({
    attributes: ['id', 'welfare_fund', 'effective_month'],
    order: [['id', 'DESC']],
    transaction,
  })

  let fallbackLatest: { amount: number; effectiveMonth: string } | null = null
  let latestApplicable: { amount: number; effectiveMonth: string; monthValue: number } | null =
    null

  for (const row of rows) {
    const effectiveMonth = row.effective_month
    const amount = money(numberValue(row.welfare_fund))
    if (!fallbackLatest) fallbackLatest = { amount, effectiveMonth }

    const rowMonth = parseEffectiveMonth(effectiveMonth)
    if (!settlementMonth || !rowMonth || rowMonth.isAfter(settlementMonth, 'month')) {
      continue
    }

    const monthValue = rowMonth.valueOf()
    if (!latestApplicable || monthValue > latestApplicable.monthValue) {
      latestApplicable = { amount, effectiveMonth, monthValue }
    }
  }

  return latestApplicable ?? fallbackLatest ?? { amount: 0, effectiveMonth: '' }
}

export const finalSettlementCalculationUseCase = async (
  input: FinalSettlementCalculationInput,
  payrollReportRepo: Pick<
    MySqlEmployeePayrollReportRepoPort<Transaction>,
    'employeePayrollReport'
  >,
  transaction: Transaction,
) => {
  const resignationDate = dayjs(input.resignation_date)
  const expectedLastWorkingDay = dayjs(input.expected_last_working_day)
  const actualLastWorkingDay = dayjs(input.actual_last_working_day)

  if (
    !resignationDate.isValid() ||
    !expectedLastWorkingDay.isValid() ||
    !actualLastWorkingDay.isValid()
  ) {
    throw new Error('Invalid final settlement date')
  }
  if (expectedLastWorkingDay.isBefore(resignationDate, 'day')) {
    throw new Error('Expected last working day cannot be before resignation date')
  }
  if (actualLastWorkingDay.isBefore(resignationDate, 'day')) {
    throw new Error('Actual last working day cannot be before resignation date')
  }

  const payrollFrom = actualLastWorkingDay.startOf('month').format('YYYY-MM-DD')
  const payrollTo = actualLastWorkingDay.format('YYYY-MM-DD')
  const payrollResult = await employeePayrollReportUseCase(
    1,
    1,
    JSON.stringify({ id: input.employee_id }),
    '',
    payrollReportRepo,
    transaction,
    '',
    payrollFrom,
    payrollTo,
    '',
    false,
  )

  const payrollRows = (payrollResult as { rows?: unknown[] }).rows ?? []
  if (payrollRows.length === 0) {
    throw new Error('Employee not found for final settlement calculation')
  }

  const payroll = plainRow(payrollRows[0])
  const effectiveMonth = String(
    payroll.effectiveMonth ?? dayjs(payrollTo).format('MMM-YYYY'),
  )
  const staffWelfareFund = await getLatestStaffWelfareFund(
    effectiveMonth,
    transaction,
  )

  const leaveBalance = money(
    input.leave_accrual - Math.max(0, input.leave_days_utilised),
  )
  const monthlyBasicSalary =
    numberValue(payroll.monthly_basic_salary) ||
    numberValue(payroll.emp_basic_salary) ||
    numberValue(payroll.monthly_total_salary) ||
    numberValue(payroll.total_salary)
  const monthlyGrossSalary =
    numberValue(payroll.monthly_gross_salary) ||
    numberValue(payroll.emp_gross_salary) ||
    numberValue(payroll.monthly_total_salary)
  const weeklySalary = money((monthlyBasicSalary * 12) / 52)
  const daySalary = money(weeklySalary / 5)
  const payPerDay = money((monthlyBasicSalary * 12) / 365)
  const adjustedWorkingDays = input.leave_days_utilised < 0
    ? Math.max(0, input.working_days_month + input.leave_days_utilised)
    : input.working_days_month
  const workedDaysPay = money(adjustedWorkingDays * payPerDay)
  const leaveEncashmentCalculation = money(monthlyBasicSalary / 12)
  const monthlyLeaveValue = FINAL_SETTLEMENT_MONTHLY_LEAVE_ACCRUAL
  const leaveDailyRate = money(
    leaveEncashmentCalculation / monthlyLeaveValue,
  )
  const totalLeavePay = money(
    (leaveEncashmentCalculation * leaveBalance) / monthlyLeaveValue,
  )
  const grossPay = money(monthlyBasicSalary + totalLeavePay + workedDaysPay)
  const nssfRate =
    numberValue(payroll.kenya_nssf_rate_applied) || DEFAULT_NSSF_RATE
  const nssfTiers = computeKenyaNssfEmployeeTiersMonthly(
    monthlyBasicSalary,
    nssfRate,
  )
  const nssfTierOne = wholeShilling(nssfTiers.nssf_tire_one)
  const nssfTierTwo = wholeShilling(monthlyBasicSalary * nssfRate)
  const empNssf = wholeShilling(nssfTierOne + nssfTierTwo)
  const empShif = wholeShilling(computeKenyaShifFromBasic(monthlyBasicSalary))
  const housing = computeKenyaHousingLevyFromBasic(monthlyBasicSalary)
  const empHousing = wholeShilling(housing.employee)
  const orgHousing = wholeShilling(housing.employer)
  const pensionForTax = wholeShilling(numberValue(payroll.kenya_pension_for_tax))
  const empPension = wholeShilling(numberValue(payroll.kenya_emp_pension))
  const orgPension = wholeShilling(numberValue(payroll.kenya_org_pension))
  const paye = computeKenyaPayeMonthly(
    grossPay,
    pensionForTax,
    empNssf,
    empShif,
    empHousing,
  )
  const payeCharged = wholeShilling(paye.payeBeforeRelief)
  const empPaye = wholeShilling(paye.payePayable)
  const staffWelfare = wholeShilling(staffWelfareFund.amount)
  const bankCharge = wholeShilling(numberValue(payroll.kenya_bank_charges))
  const tableDeductions = money(
    numberValue(payroll.total_loans) +
    numberValue(payroll.total_other_deduction) +
    numberValue(payroll.total_csr_deduction) +
    numberValue(payroll.total_helb_deduction) +
    numberValue(payroll.total_hfcl_deduction) +
    numberValue(payroll.total_MhasibuSacco_deduction) +
    numberValue(payroll.total_advance),
  )
  const empTotalDeduction = wholeShilling(
    empPaye +
    nssfTierOne +
    nssfTierTwo +
    empHousing +
    staffWelfare +
    empShif +
    bankCharge +
    tableDeductions,
  )
  const netPayTransferToBank = wholeShilling(grossPay - empTotalDeduction)
  const noticeShortfallCalendarDays = Math.max(
    0,
    expectedLastWorkingDay.diff(actualLastWorkingDay, 'day'),
  )
  const noticeDailyRate =
    input.notice_period_days > 0
      ? money(monthlyGrossSalary / input.notice_period_days)
      : 0
  const noticePayDeduction = money(
    noticeShortfallCalendarDays * noticeDailyRate,
  )
  const calculatedExpectedLastWorkingDay = resignationDate
    .add(Math.max(0, input.notice_period_days - 1), 'day')
    .format('YYYY-MM-DD')
  const finalSettlementAmount = money(
    netPayTransferToBank - noticePayDeduction,
  )
  const settlement = {
    employee_id: input.employee_id,
    effective_month: effectiveMonth,
    emp_code: String(payroll.code ?? ''),
    designation_id: nullableId(payroll.emp_designation_id),
    department_id: nullableId(payroll.emp_department_id),
    basic: formatMoneyString(monthlyBasicSalary),
    total_salary: formatMoneyString(grossPay),
    gross_salary: formatMoneyString(grossPay),
    other_deduction: formatMoneyString(payroll.total_other_deduction),
    bank_charge: formatMoneyString(bankCharge),
    nita: String(payroll.nita ?? EMP_PAYROLL_NITA_DEFAULT),
    advance: formatMoneyString(payroll.total_advance),
    loans: formatMoneyString(payroll.total_loans),
    other_allowance: formatMoneyString(payroll.total_other_allowance),
    bonus: formatMoneyString(payroll.total_bonus),
    emp_nssf: formatMoneyString(empNssf),
    nssf_tire_one: formatMoneyString(nssfTierOne),
    nssf_tire_two: formatMoneyString(nssfTierTwo),
    emp_paye: formatMoneyString(empPaye),
    emp_housig: formatMoneyString(empHousing),
    emp_shif: formatMoneyString(empShif),
    pension: formatMoneyString(pensionForTax),
    emp_pension: formatMoneyString(empPension),
    org_pension: formatMoneyString(orgPension),
    emp_total_deduction: formatMoneyString(empTotalDeduction),
    org_nssf: formatMoneyString(empNssf),
    org_housing: formatMoneyString(orgHousing),
    tax_relief: formatMoneyString(paye.payeBeforeRelief - paye.payePayable),
    gross_taxable: formatMoneyString(paye.taxableIncome),
    exchange_rate: formatMoneyString(payroll.exchange_rate),
    currency_id: nullableId(payroll.currency_id),
    sponsor_id: nullableId(payroll.emp_doc_sponsor_id),
    date_of_joining: String(payroll.emp_join_date ?? ''),
    last_working_day: payrollTo,
    payroll_from: payrollFrom,
    payroll_to: payrollTo,
    total_working_days: String(adjustedWorkingDays),
    total_allowance: formatMoneyString(totalLeavePay + workedDaysPay),
    total_leave_balance: formatMoneyString(leaveBalance),
    total_leave_pay: formatMoneyString(totalLeavePay),
    net_salary: formatMoneyString(netPayTransferToBank),
    final_settlement_amount: formatMoneyString(finalSettlementAmount),
  }

  return {
    employee_id: input.employee_id,
    resignation_date: resignationDate.format('YYYY-MM-DD'),
    notice_period_days: input.notice_period_days,
    expected_last_working_day: expectedLastWorkingDay.format('YYYY-MM-DD'),
    calculated_expected_last_working_day: calculatedExpectedLastWorkingDay,
    expected_last_working_day_matches_notice_period:
      expectedLastWorkingDay.format('YYYY-MM-DD') ===
      calculatedExpectedLastWorkingDay,
    actual_last_working_day: payrollTo,
    payroll_from: payrollFrom,
    payroll_to: payrollTo,
    leave_accrual: money(input.leave_accrual),
    leave_days_utilised: money(input.leave_days_utilised),
    total_leave_balance: leaveBalance,
    basic_pay: monthlyBasicSalary,
    monthly_gross_salary: monthlyGrossSalary,
    working_days_month: adjustedWorkingDays,
    worked_days_pay: workedDaysPay,
    gross_pay: grossPay,
    paye_charged: payeCharged,
    weekly_salary: weeklySalary,
    day_salary: daySalary,
    pay_per_day: payPerDay,
    leave_entitlement_per_year: FINAL_SETTLEMENT_LEAVE_ENTITLEMENT_PER_YEAR,
    monthly_accrual: FINAL_SETTLEMENT_MONTHLY_LEAVE_ACCRUAL,
    leave_encashment_calculation: leaveEncashmentCalculation,
    monthly_leave_value: monthlyLeaveValue,
    leave_daily_rate: leaveDailyRate,
    total_leave_pay: totalLeavePay,
    notice_shortfall_calendar_days: noticeShortfallCalendarDays,
    notice_daily_rate: noticeDailyRate,
    notice_pay_deduction: noticePayDeduction,
    nssf_tier_one: nssfTierOne,
    nssf_tier_two: nssfTierTwo,
    emp_nssf: empNssf,
    housing_levy: empHousing,
    shif: empShif,
    staff_welfare: staffWelfare,
    staff_welfare_effective_month: staffWelfareFund.effectiveMonth,
    bank_charge: bankCharge,
    paye: empPaye,
    total_deductions: empTotalDeduction,
    net_pay_transfer_to_bank: netPayTransferToBank,
    payroll_net_salary: netPayTransferToBank,
    final_settlement_amount: finalSettlementAmount,
    settlement,
    payroll,
  }
}

export const finalSettlementCreateUseCase = async (
  input: PostApiV1FinalSettlementBody,
  finalSettlementRepo: Pick<
    MySqlEmpFinalSettlementRepoPort<Transaction>,
    'create' | 'createAllowance' | 'createRecruitmentExpenses'
  >,
  transaction: Transaction,
  employeeRepo: Pick<
    MySqlEmployeeRepoPort<Transaction>,
    'getEmployeeName'
  >,
) => {
  const final_settlement_id = await finalSettlementRepo.create(
    input,
    transaction,
  )

  if (input.separation_master_id) {
    await empFinalSettlementData.employee.update(
      { separation_master_id: input.separation_master_id },
      { where: { id: input.employee_id }, transaction },
    )
  }

  let allowance: PostApiV1FinalSettlementBodyAllowancesItem[] = []
  let recruitmentExpenses: PostApiV1FinalSettlementBodyRecruitmentExpensesItem[] =
    []

  if (input.allowances) {
    allowance = input.allowances
  }
  if (input.recruitmentExpenses) {
    recruitmentExpenses = input.recruitmentExpenses
  }

  await finalSettlementRepo.createAllowance(
    allowance,
    final_settlement_id,
    transaction,
  )
  await finalSettlementRepo.createRecruitmentExpenses(
    recruitmentExpenses,
    final_settlement_id,
    transaction,
  )
  const template = await empFinalSettlementData.notificationTemplates.findOne({
    where: { id: 41 },
  })

  const employeeName = await employeeRepo.getEmployeeName(
    input.employee_id!,
    transaction,
  )

  const userName = await employeeRepo.getEmployeeName(
    input.created_by!,
    transaction,
  )

  if (!employeeName) {
    return 'Employee ID not found'
  }
  if (!userName) {
    return 'Employee ID not found'
  }
  const newMessage = template?.template
    .replace('#EmployeeName', employeeName.employee_name)
    .replace('#UserName', userName.employee_name)

  const notificationInput: PostApiV1NotificationsBody = {
    template_id: 41,
    created_by: input.created_by,
    module_url: `${FRONT_ENDPOINT}/final-settlement`,
    team_member: [260],
    header_message: `FinalSettlement prepared for ${employeeName.employee_name} `,
    entity_id: final_settlement_id,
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
  return { success: true }
}
export const finalSettlementListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  finalSettlementRepo: Pick<
    MySqlEmpFinalSettlementRepoPort<Transaction>,
    'list'
  >,
  start_date: string,
  end_date: string,
  transaction: Transaction,
  is_active: string,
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
  const date_field = 'created_at'
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  }

  if (sortDirection) {
    const parsedSort = JSON.parse(sortDirection)
    multipleSort = Object.entries(parsedSort) // [["id", "ASC"]]
  }

  const updatedList: string[] = Object.keys(empFinalSettlementData.empFinalSettlement.getAttributes())

  const models: TModelsArray[] = []

  let include: TModuleIncludedWithExcluded<TModelsArray> = []

  const createdByWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.createdBy,
  )
  const employeeWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.employee,
  )
  const reviewedByWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.reviewedBy,
  )
  const approvedByWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.approvedBy,
  )
  const updatedByWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.updatedBy,
  )
  const rejectedByWhereClause = generateWhereClause(
    'employee_name',
    parsedSearch?.rejectedBy,
  )
  for (const item of models) {
    include.push({ model: item, attributes: { include: ['id', 'name'] } })
  }
  include.push(
    {
      model: empFinalSettlementData.employee,
      as: 'createdBy',
      attributes: ['id', 'employee_name'],
      ...(createdByWhereClause && { where: createdByWhereClause }),
    },
    {
      model: empFinalSettlementData.employee,
      as: 'employee',
      attributes: ['id', 'employee_name', 'code'],
      ...(employeeWhereClause && { where: employeeWhereClause }),
    },
    {
      model: empFinalSettlementData.employee,
      as: 'reviewedBy',
      attributes: ['id', 'employee_name'],
      ...(reviewedByWhereClause && { where: reviewedByWhereClause }),
    },
    {
      model: empFinalSettlementData.employee,
      as: 'approvedBy',
      attributes: ['id', 'employee_name'],
      ...(approvedByWhereClause && { where: approvedByWhereClause }),
    },
    {
      model: empFinalSettlementData.employee,
      as: 'updatedBy',
      attributes: ['id', 'employee_name'],
      ...(updatedByWhereClause && { where: updatedByWhereClause }),
    },
    {
      model: empFinalSettlementData.employee,
      as: 'rejectedBy',
      attributes: ['id', 'employee_name'],
      ...(rejectedByWhereClause && { where: rejectedByWhereClause }),
    },
  )

  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    finalSettlementRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
  return result
}
export const getSingleFinalSettlementUseCase = async (
  id: number,
  finalSettlementRepo: Pick<
    MySqlEmpFinalSettlementRepoPort<Transaction>,
    'getSingle'
  >,
  transaction: Transaction,
) => {
  let include: any = []
  include.push(
    {
      model: empFinalSettlementData.employee,
      as: 'createdBy',
      attributes: ['id', 'employee_name'],
    },
    {
      model: empFinalSettlementData.employee,
      as: 'employee',
      attributes: ['id', 'employee_name', 'code'],
      include: [
        {
          model: empFinalSettlementData.designation,
          as: 'empDesignation',
          attributes: ['id', 'name', 'leave_eligible'],
        },
        {
          model: empFinalSettlementData.department,
          as: 'empDepartment',
          attributes: ['id', 'name'],
        },
        {
          model: empFinalSettlementData.employee,
          attributes: ['id', 'employee_name'],
          as: 'empSupervisorName',
        },
      ],
    },
    {
      model: empFinalSettlementData.employee,
      as: 'reviewedBy',
      attributes: ['id', 'employee_name'],
    },
    {
      model: empFinalSettlementData.employee,
      as: 'approvedBy',
      attributes: ['id', 'employee_name'],
    },
    {
      model: empFinalSettlementData.employee,
      as: 'rejectedBy',
      attributes: ['id', 'employee_name'],
    },
    {
      model: empFinalSettlementData.employee,
      as: 'updatedBy',
      attributes: ['id', 'employee_name'],
    },
  )
  const finalSettlement = await finalSettlementRepo.getSingle(
    id,
    include,
    transaction,
  )
  return finalSettlement || 'Not found with this id'
}
export const finalSettlementUpdateUseCase = async (
  id: number,
  input: PutApiV1FinalSettlementIdBody,
  proposalRepo: Pick<
    MySqlEmpFinalSettlementRepoPort<Transaction>,
    'update' | 'updateAllowance' | 'updateRecruitmentExpenses'
  >,
  transaction: Transaction,
  employeeRepo: Pick<
    MySqlEmployeeRepoPort<Transaction>,
    'getEmployeeName'
  >,
) => {
  const { allowances, recruitmentExpenses } = input

  if (input.reviewed_by) {
    const template = await empFinalSettlementData.notificationTemplates.findOne({
      where: { id: 42 },
    })

    const employeeName = await employeeRepo.getEmployeeName(
      input.employee_id!,
      transaction,
    )

    if (!employeeName) {
      return 'Employee ID not found'
    }

    const newMessage = template?.template.replace(
      '#EmployeeName',
      employeeName.employee_name,
    )

    const notificationInput: PostApiV1NotificationsBody = {
      template_id: 42,
      created_by: input.reviewed_by,
      module_url: `${FRONT_ENDPOINT}/final-settlement`,
      manage_partner: [31],
      header_message: `FinalSettlement Review for ${employeeName.employee_name} `,
      entity_id: id,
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
  } else if (input.approved_by) {
    const template = await empFinalSettlementData.notificationTemplates.findOne({
      where: { id: 43 },
    })

    const employeeName = await employeeRepo.getEmployeeName(
      input.employee_id!,
      transaction,
    )
    const userName = await employeeRepo.getEmployeeName(
      input.approved_by!,
      transaction,
    )
    if (!employeeName) {
      return 'Employee ID not found'
    }
    if (!userName) {
      return 'Employee ID not found'
    }
    const newMessage = template?.template
      .replace('#EmployeeName', employeeName.employee_name)
      .replace('#ApprovedEmployee', userName.employee_name)

    const notificationInput: PostApiV1NotificationsBody = {
      template_id: 43,
      created_by: input.reviewed_by,
      module_url: `${FRONT_ENDPOINT}/final-settlement`,
      manage_partner: [3],
      header_message: `FinalSettlement Final Approval for ${employeeName.employee_name} `,
      entity_id: id,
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

  if (input.final_approved_by && input.is_final_approver == 1) {
    await empFinalSettlementData.employee.update(
      {
        is_active: 0,
        final_settlement_date: input.last_working_day,
      },
      {
        where: { id: input.employee_id },
        transaction,
      },
    ),
      await empFinalSettlementData.employee_Login.update(
        { is_active: 0 },
        { where: { employee_id: input.employee_id } },
      )
  }
  // ✅ Perform updates
  const updated = proposalRepo.update(id, input, transaction)

  const updatedAllowance = allowances
    ? proposalRepo.updateAllowance(id, allowances, transaction)
    : Promise.resolve([])

  const updatedRecruitmentExpenses = recruitmentExpenses
    ? proposalRepo.updateRecruitmentExpenses(
      id,
      recruitmentExpenses,
      transaction,
    )
    : Promise.resolve([])

  // ✅ Wait for all
  await Promise.all([updated, updatedAllowance, updatedRecruitmentExpenses])

  return { success: true }
}

export const empWorkingDaysUseCase = async (
  transaction: Transaction,
  repo: MySqlEmpFinalSettlementRepoPort<Transaction>,
  emp_id: number,
  start_date: string,
  end_date: string,
) => {
  const result = await repo.empWorkingDays(
    transaction,
    emp_id,
    start_date,
    end_date,
  )
  return result
}
