import { Op, Transaction } from 'sequelize'
import ExcelJS from 'exceljs'
import dayjs from 'dayjs'
import {
  calculateProRatedLeave, 
  calculateFinalSettlementBalance,
  calculateAccruedDays,
  calculateLeaveBalance,
  calculateProratedDays,
  calculateRolloverDays,
  checkLeaveEligibility,
  hoursToDays,
  resolveEntitlementDays,
  roundDays,
  TLeaveBalanceFigures,
  toIsoDate,
} from '@/application/utils/common/leaveCalculationUtils'
import { mySqlLeaveBalanceRepoPort, TPolicyBalanceInput } from '@/application/port/mysql/mySqlLeaveBalanceRepoPort'
import { MySqlEmployeeRepoPort } from '@/application/port/mysql/mySqlEmployeeReferenceRepoPort'
import {
  mySqlLeaveRequestRepoPort,
  TLeaveDayRow,
  TLeaveEmployee,
  TLeaveStatusIds,
} from '@/application/port/mysql/mySqlLeaveRequestRepoPort'
import { mySqlLeavePolicyRepoPort } from '@/application/port/mysql/hrms/mySqlLeavePolicyRepoPort'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { EmployeeLeaveBalance } from '@/infrastructure/orm/sqlize/models/EmployeeLeaveBalance'
import { mySqlLeaveBalanceDataRepository as leaveBalanceData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveBalanceDataRepository'
import { TWhereClause } from '@/domain/types/globalTypes'
import { notFoundError, TPaged } from './hrms/leaveCommon'
import { GetApiV1HrmsLeaveBalancesExportParams, GetApiV1HrmsLeaveBalancesParams } from '@/domain/types/models/api.schemas'

/**
 * Get employee leave balance
 */
export const getLeaveBalanceUseCase = async (
  emp_id: number,
  leaveBalanceRepo: Pick<mySqlLeaveBalanceRepoPort<Transaction>, 'getByEmployeeId'>,
  employeeRepo: Pick<MySqlEmployeeRepoPort<Transaction>, 'getEmployeeName'>,
  transaction: Transaction
) => {
  // Validate employee ID
  if (!emp_id || emp_id <= 0) {
    throw new Error('Invalid employee ID')
  }

  // Get employee info
  const employee = await employeeRepo.getEmployeeName(emp_id, transaction)
  if (!employee) {
    throw new Error('Employee not found')
  }

  // Get leave balance
  const balance = await leaveBalanceRepo.getByEmployeeId(emp_id, transaction)
  if (!balance) {
    throw new Error('Leave balance not initialized for this employee')
  }

  return {
    emp_id: balance.emp_id,
    employee_name: employee.employee_name,
    leave_balance: balance.leave_balance,
    last_updated: balance.updated_at
  }
}

/**
 * Initialize leave balance for a new employee
 * Calculates pro-rated leave based on joining date
 */
export const initializeLeaveBalanceUseCase = async (
  emp_id: number,
  created_by: number | undefined,
  leaveBalanceRepo: Pick<mySqlLeaveBalanceRepoPort<Transaction>, 'exists' | 'create'>,
  employeeRepo: Pick<MySqlEmployeeRepoPort<Transaction>, 'getEmployeeName'>,
  transaction: Transaction
) => {
  // Validate employee ID
  if (!emp_id || emp_id <= 0) {
    throw new Error('Invalid employee ID')
  }

  // Check if balance already exists
  const exists = await leaveBalanceRepo.exists(emp_id, transaction)
  if (exists) {
    throw new Error('Leave balance already exists for this employee')
  }

  // Get employee info
  const employee = await employeeRepo.getEmployeeName(emp_id, transaction)
  if (!employee) {
    throw new Error('Employee not found')
  }

  // Check if employee has joining date
  if (!employee.emp_join_date) {
    throw new Error('Employee joining date is required to initialize leave balance')
  }

  // Calculate pro-rated leave based on joining date
  const joiningDate = new Date(employee.emp_join_date)
  const initialBalance = calculateProRatedLeave(joiningDate)

  // Create leave balance record
  const balanceId = await leaveBalanceRepo.create(
    emp_id,
    initialBalance,
    created_by,
    transaction
  )

  return {
    id: balanceId,
    emp_id,
    employee_name: employee.employee_name,
    joining_date: joiningDate.toISOString().split('T')[0],
    initial_balance: initialBalance,
    message: `Leave balance initialized with ${initialBalance} days (pro-rated from joining date)`
  }
}

/**
 * Manually update leave balance (admin only)
 * Used for corrections or adjustments
 */
export const updateLeaveBalanceUseCase = async (
  emp_id: number,
  new_balance: number,
  updated_by: number | undefined,
  leaveBalanceRepo: Pick<mySqlLeaveBalanceRepoPort<Transaction>, 'getByEmployeeId' | 'updateBalance'>,
  employeeRepo: Pick<MySqlEmployeeRepoPort<Transaction>, 'getEmployeeName'>,
  transaction: Transaction
) => {
  // Validate inputs
  if (!emp_id || emp_id <= 0) {
    throw new Error('Invalid employee ID')
  }

  if (new_balance < 0) {
    throw new Error('Leave balance cannot be negative')
  }

  // Get employee info
  const employee = await employeeRepo.getEmployeeName(emp_id, transaction)
  if (!employee) {
    throw new Error('Employee not found')
  }

  // Check if balance exists
  const currentBalance = await leaveBalanceRepo.getByEmployeeId(emp_id, transaction)
  if (!currentBalance) {
    throw new Error('Leave balance not found. Please initialize first.')
  }

  // Update balance
  await leaveBalanceRepo.updateBalance(emp_id, new_balance, updated_by, transaction)

  return {
    emp_id,
    employee_name: employee.employee_name,
    previous_balance: currentBalance.leave_balance,
    new_balance,
    message: 'Leave balance updated successfully'
  }
}

/**
 * Deduct leave balance when annual leave is approved
 * This will be called from leave approval process
 */
export const deductLeaveBalanceUseCase = async (
  emp_id: number,
  days_to_deduct: number,
  updated_by: number | undefined,
  leaveBalanceRepo: Pick<mySqlLeaveBalanceRepoPort<Transaction>, 'getByEmployeeId' | 'deductBalance'>,
  transaction: Transaction
) => {
  // Validate inputs
  if (!emp_id || emp_id <= 0) {
    throw new Error('Invalid employee ID')
  }

  if (days_to_deduct <= 0) {
    throw new Error('Days to deduct must be greater than 0')
  }

  // Get current balance
  const currentBalance = await leaveBalanceRepo.getByEmployeeId(emp_id, transaction)
  if (!currentBalance) {
    throw new Error('Leave balance not found. Please initialize first.')
  }

  // Check if sufficient balance
  if (currentBalance.leave_balance < days_to_deduct) {
    throw new Error(
      `Insufficient leave balance. Available: ${currentBalance.leave_balance} days, Requested: ${days_to_deduct} days`
    )
  }

  // Deduct balance
  const new_balance = await leaveBalanceRepo.deductBalance(
    emp_id,
    days_to_deduct,
    updated_by,
    transaction
  )

  return {
    emp_id,
    previous_balance: currentBalance.leave_balance,
    deducted: days_to_deduct,
    new_balance,
    message: `${days_to_deduct} days deducted successfully`
  }
}

/**
 * Annual reset: Add 22 days to all employee balances (October 1st)
 * This will be called by scheduled job
 */
export const annualLeaveResetUseCase = async (
  leaveBalanceRepo: Pick<mySqlLeaveBalanceRepoPort<Transaction>, 'getAll' | 'addBalance'>,
  transaction: Transaction,
  updated_by?: number
) => {
  const ANNUAL_ENTITLEMENT = 22

  // Get all leave balances
  const allBalances = await leaveBalanceRepo.getAll(transaction)

  const results = []

  // Add 22 days to each employee's balance
  for (const balance of allBalances) {
    const new_balance = await leaveBalanceRepo.addBalance(
      balance.emp_id,
      ANNUAL_ENTITLEMENT,
      updated_by,
      transaction
    )

    results.push({
      emp_id: balance.emp_id,
      previous_balance: balance.leave_balance,
      added: ANNUAL_ENTITLEMENT,
      new_balance
    })
  }

  return {
    total_employees: results.length,
    annual_entitlement: ANNUAL_ENTITLEMENT,
    results,
    message: `Annual leave reset completed. ${ANNUAL_ENTITLEMENT} days added to ${results.length} employees.`
  }
}

/**
 * Calculate final settlement balance for employee leaving mid-cycle
 * Formula: Current balance + (Working days from cycle start to last working day / 365) * 22
 * 
 * This is used when employee is leaving and needs final settlement calculation
 */
export const calculateFinalSettlementUseCase = async (
  emp_id: number,
  last_working_day: string, // Format: YYYY-MM-DD
  leaveBalanceRepo: Pick<mySqlLeaveBalanceRepoPort<Transaction>, 'getByEmployeeId'>,
  employeeRepo: Pick<MySqlEmployeeRepoPort<Transaction>, 'getEmployeeName'>,
  transaction: Transaction
) => {
  // Validate employee ID
  if (!emp_id || emp_id <= 0) {
    throw new Error('Invalid employee ID')
  }

  // Validate last working day
  if (!last_working_day) {
    throw new Error('Last working day is required')
  }

  const lastWorkingDayDate = new Date(last_working_day)
  if (isNaN(lastWorkingDayDate.getTime())) {
    throw new Error('Invalid last working day format. Use YYYY-MM-DD')
  }

  // Get employee info
  const employee = await employeeRepo.getEmployeeName(emp_id, transaction)
  if (!employee) {
    throw new Error('Employee not found')
  }

  // Get current leave balance
  const balance = await leaveBalanceRepo.getByEmployeeId(emp_id, transaction)
  if (!balance) {
    throw new Error('Leave balance not found. Please initialize first.')
  }

  // Calculate final settlement balance
  const currentBalance = balance.leave_balance
  const finalBalance = calculateFinalSettlementBalance(currentBalance, lastWorkingDayDate)
  const proRatedAddition = finalBalance - currentBalance

  return {
    emp_id,
    employee_name: employee.employee_name,
    last_working_day: last_working_day,
    current_balance: currentBalance,
    pro_rated_addition: Math.round(proRatedAddition * 100) / 100,
    final_settlement_balance: finalBalance,
    calculation_details: {
      formula: '(Working days from cycle start to last working day / 365) * 22',
      current_balance: currentBalance,
      pro_rated_days: Math.round(proRatedAddition * 100) / 100,
      total: finalBalance
    },
    message: `Final settlement calculated: ${currentBalance} + ${Math.round(proRatedAddition * 100) / 100} = ${finalBalance} days`
  }
}

/* ================================================================================================
 * B107 Leave balance per employee, leave policy and year
 * available = (accrued for accrued policies, else entitled) + rollover (until expiry) + additional - reserved - used - pending
 * ================================================================================================ */

export type TPolicyBalanceSnapshot = {
  balance_id: number | null
  policy_id: number
  policy_title: string
  year: number
  entitled_days: number
  accrued_days: number
  rollover_days: number
  rollover_expiry_date: string | null
  rollover_active: boolean
  additional_days: number
  reserved_days: number
  used_days: number
  pending_days: number
  total_days: number
  available_days: number
  /** e.g. "4.02 day(s) of 15.02 days" */
  display: string
}

type TBalanceRow = TLeaveBalanceFigures & { id?: number | null }

const toNumber = (value: number | string | null | undefined) => roundDays(Number(value ?? 0))

export const formatBalanceDisplay = (available: number, total: number) =>
  `${available.toFixed(2)} day(s) of ${total.toFixed(2)} days`

const paygradeSettingOf = (policy: HrPolicy, employee: Pick<TLeaveEmployee, 'emp_designation_id'>) =>
  policy.hr_policy_designations?.find((p) => p.designation_id === employee.emp_designation_id)

/** Entitlement of the employee for the policy and year (paygrade duration or policy default, prorated when configured) */
export const policyEntitlementFor = (policy: HrPolicy, employee: TLeaveEmployee, year: number) => {
  const entitled = resolveEntitlementDays(paygradeSettingOf(policy, employee)?.duration_days, policy.leave_detail?.default_duration_days)
  if (!policy.is_prorated) return entitled
  const basis = {
    employment_date: employee.emp_join_date,
    contract_start_date: employee.contract_start_date,
    confirmation_date: employee.confirmation_date,
  }[policy.leave_detail?.prorate_basis ?? 'employment_date']
  return calculateProratedDays(entitled, basis ?? null, year)
}

/** Rollover expiry of the paygrade setting moved into the given year (day and month are kept) */
const rolloverExpiryFor = (policy: HrPolicy, employee: TLeaveEmployee, year: number) => {
  const expiry = paygradeSettingOf(policy, employee)?.rollover_expiry_date
  return expiry ? `${year}-${dayjs(expiry).format('MM-DD')}` : null
}

/**
 * Balance figures of an employee for a policy and year without database access.
 * A stored row is used as it is (accrued days are recalculated); without a row the entitlement
 * and the rollover of the previous year are calculated.
 */
export const buildBalanceSnapshot = (input: {
  policy: HrPolicy
  employee: TLeaveEmployee
  year: number
  today: string
  row?: TBalanceRow | null
  previousRow?: TBalanceRow | null
}): TPolicyBalanceSnapshot => {
  const { policy, employee, year, today } = input
  // stored rows come from the database as model instances: their attributes are getters that a spread would drop
  const plain = (r?: TBalanceRow | null) => (r && typeof (r as { get?: unknown }).get === 'function' ? ((r as unknown as { get: (o: object) => TBalanceRow }).get({ plain: true })) : r)
  const row = plain(input.row)
  const previousRow = plain(input.previousRow)
  const isAccrued = Boolean(policy.is_accrued)
  const entitled = row ? toNumber(row.entitled_days) : policyEntitlementFor(policy, employee, year)
  const previousAvailable = previousRow
    ? calculateLeaveBalance(previousRow, { isAccrued, today: `${year - 1}-12-31` }).available_days
    : 0
  const figures: TLeaveBalanceFigures = row ?? {
    entitled_days: entitled,
    accrued_days: 0,
    rollover_days: calculateRolloverDays(previousAvailable, paygradeSettingOf(policy, employee)?.rollover_days),
    rollover_expiry_date: rolloverExpiryFor(policy, employee, year),
    additional_days: 0,
    reserved_days: 0,
    used_days: 0,
    pending_days: 0,
  }
  const accrued = isAccrued ? calculateAccruedDays(entitled, policy.leave_detail?.accrual_frequency, year, today) : 0
  const result = calculateLeaveBalance({ ...figures, accrued_days: accrued }, { isAccrued, today })
  return {
    balance_id: row?.id ?? null,
    policy_id: policy.id,
    policy_title: policy.title,
    year,
    entitled_days: entitled,
    accrued_days: accrued,
    rollover_days: toNumber(figures.rollover_days),
    rollover_expiry_date: figures.rollover_expiry_date ? toIsoDate(figures.rollover_expiry_date) : null,
    rollover_active: result.rollover_active,
    additional_days: toNumber(figures.additional_days),
    reserved_days: toNumber(figures.reserved_days),
    used_days: toNumber(figures.used_days),
    pending_days: toNumber(figures.pending_days),
    total_days: result.total_days,
    available_days: result.available_days,
    display: formatBalanceDisplay(result.available_days, result.total_days),
  }
}

/** Days charged by a request (hours are converted with the hours per day setting) */
export const leaveDaysOf = (row: Pick<TLeaveDayRow, 'duration' | 'duration_unit' | 'total_days'>, hoursPerDay = 8) => {
  if (row.duration === null || row.duration === undefined) return toNumber(row.total_days)
  return row.duration_unit === 'hours' ? hoursToDays(Number(row.duration), hoursPerDay) : toNumber(row.duration)
}

export type TBalanceRefreshDeps = {
  balanceRepo: Pick<
    mySqlLeaveBalanceRepoPort<Transaction>,
    'findPolicyBalance' | 'createPolicyBalance' | 'updatePolicyBalance' | 'sumAdjustmentDays'
  >
  requestRepo: Pick<mySqlLeaveRequestRepoPort<Transaction>, 'listPolicyRequestDays'>
}

/**
 * Recalculates and saves the balance row of an employee for a policy and year: used / pending days from
 * the policy requests, additional / reserved days from the active leave day actions. Called after every
 * change of a request or an adjustment, so the stored figures never drift.
 */
export const refreshPolicyBalance = async (
  input: {
    employee: TLeaveEmployee
    policy: HrPolicy
    year: number
    statuses: TLeaveStatusIds
    hoursPerDay?: number
    userId?: number
    today?: string
  },
  deps: TBalanceRefreshDeps,
  transaction: Transaction,
): Promise<TPolicyBalanceSnapshot> => {
  const { employee, policy, year, statuses } = input
  const today = input.today ?? dayjs().format('YYYY-MM-DD')
  const row = await deps.balanceRepo.findPolicyBalance(employee.id, policy.id, year, transaction)
  const previousRow = row ? null : await deps.balanceRepo.findPolicyBalance(employee.id, policy.id, year - 1, transaction)
  const base = buildBalanceSnapshot({ policy, employee, year, today, row, previousRow })

  const requests = await deps.requestRepo.listPolicyRequestDays(employee.id, policy.id, year, transaction)
  const sumDays = (statusId: number) =>
    roundDays(requests.filter((r) => r.status_id === statusId).reduce((total, r) => total + leaveDaysOf(r, input.hoursPerDay), 0))

  const figures: TBalanceRow = {
    id: row?.id ?? null,
    entitled_days: base.entitled_days,
    accrued_days: base.accrued_days,
    rollover_days: base.rollover_days,
    rollover_expiry_date: base.rollover_expiry_date,
    used_days: sumDays(statuses.approved),
    pending_days: sumDays(statuses.pending),
    additional_days: await deps.balanceRepo.sumAdjustmentDays(employee.id, policy.id, year, 'additional', transaction),
    reserved_days: await deps.balanceRepo.sumAdjustmentDays(employee.id, policy.id, year, 'reserved', transaction),
  }
  const snapshot = buildBalanceSnapshot({ policy, employee, year, today, row: figures })

  const values: TPolicyBalanceInput = {
    entitled_days: snapshot.entitled_days,
    accrued_days: snapshot.accrued_days,
    rollover_days: snapshot.rollover_days,
    rollover_expiry_date: snapshot.rollover_expiry_date,
    used_days: snapshot.used_days,
    pending_days: snapshot.pending_days,
    additional_days: snapshot.additional_days,
    reserved_days: snapshot.reserved_days,
    // kept as the available figure so the old /employee/{id}/leave-balance endpoints show the same number
    leave_balance: snapshot.available_days,
  }
  if (row) {
    await deps.balanceRepo.updatePolicyBalance(row.id, { ...values, updated_by: input.userId }, transaction)
    return snapshot
  }
  const created = await deps.balanceRepo.createPolicyBalance(
    { ...values, emp_id: employee.id, policy_id: policy.id, year, created_by: input.userId },
    transaction,
  )
  return { ...snapshot, balance_id: created.id }
}

/** Leave policies the employee may use (eligibility rules of the policy) */
export const eligibleLeavePolicies = (policies: HrPolicy[], employee: TLeaveEmployee, today: string) =>
  policies.filter(
    (policy) =>
      policy.leave_detail &&
      !checkLeaveEligibility({
        policy,
        detail: policy.leave_detail,
        paygradeIds: (policy.hr_policy_designations ?? []).map((p) => p.designation_id),
        employee,
        today,
      }).length,
  )

type TBalanceQueryDeps = {
  balanceRepo: Pick<mySqlLeaveBalanceRepoPort<Transaction>, 'listPolicyBalances' | 'listEmployees'>
  requestRepo: Pick<mySqlLeaveRequestRepoPort<Transaction>, 'getEmployeesForLeave' | 'getEmployeeForLeave' | 'listEmployeeRequests'>
  policyRepo: Pick<mySqlLeavePolicyRepoPort<Transaction>, 'listWithSettings'>
}

/** Balances of the given employees for their eligible policies (stored rows, no recalculation) */
const balancesForEmployees = async (
  employees: TLeaveEmployee[],
  policyId: number | null,
  year: number,
  deps: TBalanceQueryDeps,
  transaction: Transaction,
) => {
  const today = dayjs().format('YYYY-MM-DD')
  const policies = await deps.policyRepo.listWithSettings(policyId ? [policyId] : null, transaction)
  const ids = employees.map((e) => e.id)
  const policyIds = policies.map((p) => p.id)
  const rows = await deps.balanceRepo.listPolicyBalances(ids, policyIds, year, transaction)
  const previousRows = await deps.balanceRepo.listPolicyBalances(ids, policyIds, year - 1, transaction)
  const key = (row: EmployeeLeaveBalance) => `${row.emp_id}-${row.policy_id}`
  const byKey = new Map(rows.map((r) => [key(r), r]))
  const previousByKey = new Map(previousRows.map((r) => [key(r), r]))

  return new Map(
    employees.map((employee) => [
      employee.id,
      eligibleLeavePolicies(policies, employee, today).map((policy) =>
        buildBalanceSnapshot({
          policy,
          employee,
          year,
          today,
          row: byKey.get(`${employee.id}-${policy.id}`),
          previousRow: previousByKey.get(`${employee.id}-${policy.id}`),
        }),
      ),
    ]),
  )
}

/** Available leave days cards of the logged-in employee */
export const myLeaveBalancesUseCase = async (employeeId: number, year: number, deps: TBalanceQueryDeps, transaction: Transaction) => {
  const employee = await deps.requestRepo.getEmployeeForLeave(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  const balances = await balancesForEmployees([employee], null, year, deps, transaction)
  return balances.get(employee.id) ?? []
}

/** GET /hrms/leave/balances (year defaulted by the controller) */
export type TLeaveBalanceQuery = TPaged<GetApiV1HrmsLeaveBalancesParams> & { year: number }

const balanceEmployeeOptions = (query: TLeaveBalanceQuery, transaction: Transaction) => {
  const where: TWhereClause = { [Op.and]: [{ is_active: 1 }] }
  if (query.employee_id) where[Op.and].push({ id: query.employee_id })
  if (query.department_id) where[Op.and].push({ emp_department_id: query.department_id })
  if (query.search) {
    where[Op.and].push({
      [Op.or]: [{ employee_name: { [Op.like]: `%${query.search}%` } }, { code: { [Op.like]: `%${query.search}%` } }],
    })
  }
  return {
    where,
    attributes: ['id', 'code', 'employee_name', 'profile_image', 'emp_department_id', 'emp_designation_id'],
    include: [
      { model: leaveBalanceData.department, as: 'empDepartment', attributes: ['id', 'name'] },
      { model: leaveBalanceData.designation, as: 'empDesignation', attributes: ['id', 'name'] },
    ],
    order: [['employee_name', 'ASC']] as [string, string][],
    distinct: true,
    transaction,
  }
}

/** Leave Balance screen: employees with Balance and Rollover per eligible policy */
export const leaveBalanceListUseCase = async (query: TLeaveBalanceQuery, deps: TBalanceQueryDeps, transaction: Transaction) => {
  const { rows, count } = await deps.balanceRepo.listEmployees({
    ...balanceEmployeeOptions(query, transaction),
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
  })
  const employees = await deps.requestRepo.getEmployeesForLeave(rows.map((r) => r.id), transaction)
  const balances = await balancesForEmployees(employees, query.policy_id ?? null, query.year, deps, transaction)
  return {
    count,
    rows: rows.map((employee) => ({
      ...employee.toJSON(),
      year: query.year,
      balances: balances.get(employee.id) ?? [],
    })),
  }
}

const EXPORT_LIMIT = 5000

/** Export Leave Balance (xlsx), same filters as the list */
export const leaveBalanceExportUseCase = async (query: GetApiV1HrmsLeaveBalancesExportParams & { year: number }, deps: TBalanceQueryDeps, transaction: Transaction) => {
  const { rows } = await deps.balanceRepo.listEmployees({ ...balanceEmployeeOptions({ ...query, page: 1, pageSize: EXPORT_LIMIT }, transaction), limit: EXPORT_LIMIT })
  const employees = await deps.requestRepo.getEmployeesForLeave(rows.map((r) => r.id), transaction)
  const balances = await balancesForEmployees(employees, query.policy_id ?? null, query.year, deps, transaction)

  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(`Leave Balance ${query.year}`)
  sheet.columns = [
    { header: 'Staff ID', key: 'code', width: 14 },
    { header: 'Employee Name', key: 'employee_name', width: 30 },
    { header: 'Department', key: 'department', width: 24 },
    { header: 'Leave Policy', key: 'policy', width: 26 },
    { header: 'Year', key: 'year', width: 8 },
    { header: 'Entitled', key: 'entitled', width: 10 },
    { header: 'Accrued', key: 'accrued', width: 10 },
    { header: 'Rollover', key: 'rollover', width: 10 },
    { header: 'Additional', key: 'additional', width: 11 },
    { header: 'Reserved', key: 'reserved', width: 10 },
    { header: 'Used', key: 'used', width: 10 },
    { header: 'Pending', key: 'pending', width: 10 },
    { header: 'Balance', key: 'balance', width: 10 },
  ]
  sheet.getRow(1).font = { bold: true }
  for (const employee of rows) {
    for (const balance of balances.get(employee.id) ?? []) {
      sheet.addRow({
        code: employee.code,
        employee_name: employee.employee_name,
        department: employee.empDepartment?.name ?? '',
        policy: balance.policy_title,
        year: balance.year,
        entitled: balance.entitled_days,
        accrued: balance.accrued_days,
        rollover: balance.rollover_active ? balance.rollover_days : 0,
        additional: balance.additional_days,
        reserved: balance.reserved_days,
        used: balance.used_days,
        pending: balance.pending_days,
        balance: balance.available_days,
      })
    }
  }
  return {
    fileName: `leave-balance-${query.year}.xlsx`,
    buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
  }
}

/** Employee details > LEAVE tab: balance per policy and the full leave history (old CRM requests included) */
export const employeeLeaveSummaryUseCase = async (employeeId: number, year: number, deps: TBalanceQueryDeps, transaction: Transaction) => {
  const employee = await deps.requestRepo.getEmployeeForLeave(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  const balances = (await balancesForEmployees([employee], null, year, deps, transaction)).get(employee.id) ?? []
  const history = await deps.requestRepo.listEmployeeRequests(employeeId, transaction)
  return {
    employee: { id: employee.id, code: employee.code, employee_name: employee.employee_name },
    year,
    balances,
    history: history.map((request) => ({
      ...request.toJSON(),
      leave_type: request.policy?.title ?? request.requestType?.name ?? null,
    })),
  }
}
