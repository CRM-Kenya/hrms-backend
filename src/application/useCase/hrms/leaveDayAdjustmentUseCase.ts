import { Op, Transaction, WhereOptions } from 'sequelize'
import dayjs from 'dayjs'
import {
  GetApiV1HrmsLeaveReservedDaysParams,
  PostApiV1HrmsLeaveAdditionalDaysBody,
  PostApiV1HrmsLeaveAdditionalDaysBulkActionBody,
  PostApiV1HrmsLeaveBlockedDaysBody,
  PostApiV1HrmsLeaveReservedDaysBody,
  PutApiV1HrmsLeaveAdditionalDaysIdBody,
  PutApiV1HrmsLeaveBlockedDaysIdBody,
  PutApiV1HrmsLeaveReservedDaysIdBody,
} from '@/domain/types/models/api.schemas'
import {
  mySqlLeaveDayAdjustmentRepoPort,
  TLeaveAdjustmentEmployeeRow,
  TLeaveAdjustmentHeader,
  TLeaveAdjustmentTarget,
  TLeaveAdjustmentType,
} from '@/application/port/mysql/hrms/mySqlLeaveDayAdjustmentRepoPort'
import { mySqlLeaveRequestRepoPort, TLeaveEmployee } from '@/application/port/mysql/mySqlLeaveRequestRepoPort'
import { mySqlLeaveBalanceRepoPort } from '@/application/port/mysql/mySqlLeaveBalanceRepoPort'
import { mySqlLeavePolicyRepoPort } from '@/application/port/mysql/hrms/mySqlLeavePolicyRepoPort'
import { mySqlHrNotificationRepoPort } from '@/application/port/mysql/hrms/mySqlHrNotificationRepoPort'
import { mySqlLeaveSettingRepoPort } from '@/application/port/mysql/hrms/mySqlLeaveSettingRepoPort'
import { refreshPolicyBalance } from '../leaveBalanceUseCase'
import { sendHrNotification } from './hrNotificationUseCase'
import { loadLeaveSettings } from './leaveSettingUseCase'
import { badRequestError, currentYear, LEAVE_EVENTS, LEAVE_FRONT_URLS, LEAVE_MODULE_CODES, notFoundError, TPaged } from './leaveCommon'
import type { LeaveDayAdjustment } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustment'
import type { LeaveDayAdjustmentEmployee } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentEmployee'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { roundDays } from '@/application/utils/common/leaveCalculationUtils'
import { searchSortAndPaginate } from '@/application/utils/common/searchSortAndPaginate'
import { SearchParams, TModelsArray, TModuleIncludedWithNested, TSort, TWhereClause } from '@/domain/types/globalTypes'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '@/application/services/bulkUpload/bulkUploadService'
import { TBulkUploadColumn, TBulkUploadFile, TBulkUploadRow } from '@/application/services/bulkUpload/bulkUploadTypes'
import { mySqlLeaveDayAdjustmentDataRepository as leaveDayAdjustmentData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/hrms/mySqlLeaveDayAdjustmentDataRepository'

/**
 * B107 Reserved, Additional and Blocked Leave Days. The three screens share leave_day_adjustments
 * (adjustment_type), the selected policies, the targets (hr_audience_targets) and one row per employee and policy.
 * Reserved / additional days are applied to employee_leave_balance; blocked days stop applications on those dates.
 */

export type TAdjustmentBody =
  | PostApiV1HrmsLeaveReservedDaysBody
  | PostApiV1HrmsLeaveAdditionalDaysBody
  | PostApiV1HrmsLeaveBlockedDaysBody
  | PutApiV1HrmsLeaveReservedDaysIdBody
  | PutApiV1HrmsLeaveAdditionalDaysIdBody
  | PutApiV1HrmsLeaveBlockedDaysIdBody

export type TAdjustmentDeps = {
  adjustmentRepo: mySqlLeaveDayAdjustmentRepoPort<Transaction>
  requestRepo: Pick<
    mySqlLeaveRequestRepoPort<Transaction>,
    'getEmployeesForLeave' | 'findEmployeesByCodes' | 'getLeaveStatuses' | 'listPolicyRequestDays' | 'createBulkUploadLog' | 'updateBulkUploadLog'
  >
  balanceRepo: mySqlLeaveBalanceRepoPort<Transaction>
  policyRepo: Pick<mySqlLeavePolicyRepoPort<Transaction>, 'listWithSettings'>
  notificationRepo: mySqlHrNotificationRepoPort<Transaction>
  settingRepo: mySqlLeaveSettingRepoPort<Transaction>
}

const NOTIFY_EVENTS: Record<TLeaveAdjustmentType, string> = {
  reserved: LEAVE_EVENTS.reservedDays,
  additional: LEAVE_EVENTS.additionalDays,
  blocked: LEAVE_EVENTS.blockedDays,
}

const LABELS: Record<TLeaveAdjustmentType, string> = {
  reserved: 'Reserved leave days',
  additional: 'Additional leave days',
  blocked: 'Blocked leave days',
}

type TNormalizedAdjustment = {
  header: TLeaveAdjustmentHeader
  policyIds: number[]
  targets: TLeaveAdjustmentTarget[]
  departmentIds: number[]
  employeeIds: number[]
  mode: 'all' | 'department' | 'employee'
}

/** Form rules of the three screens (pure function) */
export const normalizeLeaveAdjustment = (type: TLeaveAdjustmentType, body: TAdjustmentBody): TNormalizedAdjustment => {
  const policyIds = [...new Set(body.policy_ids ?? [])]
  if (!policyIds.length) throw badRequestError('Choose at least one leave policy')
  const remarks = body.remarks?.trim()
  if (!remarks) throw badRequestError('Remarks are required')
  const mode = body.target_mode ?? (type === 'reserved' ? 'department' : 'employee')
  const departmentIds = [...new Set(body.department_ids ?? [])]
  const employeeIds = [...new Set(body.employee_ids ?? [])]
  if (mode === 'department' && !departmentIds.length) throw badRequestError('Choose at least one department')
  if (mode === 'employee' && !employeeIds.length) throw badRequestError('Choose at least one employee')

  const isRecurrent = type === 'additional' && Boolean(body.is_recurrent)
  let year = body.year ?? null
  let totalDays = body.total_days ?? null
  let startDate: string | null = null
  let endDate: string | null = null

  if (type === 'blocked') {
    if (!body.start_date || !body.end_date) throw badRequestError('Start date and end date are required')
    startDate = dayjs(body.start_date).format('YYYY-MM-DD')
    endDate = dayjs(body.end_date).format('YYYY-MM-DD')
    if (endDate < startDate) throw badRequestError('End date must be on or after the start date')
    year = year ?? Number(startDate.slice(0, 4))
    if (Number(startDate.slice(0, 4)) !== year || Number(endDate.slice(0, 4)) !== year) {
      throw badRequestError(`Blocked days must be within ${year}`)
    }
    // PENDING CONFIRMATION: total days of blocked days = calendar days between the dates when not given
    totalDays = totalDays ?? dayjs(endDate).diff(dayjs(startDate), 'day') + 1
  }
  if (!isRecurrent && !year) throw badRequestError('Year is required')
  if (totalDays === null || totalDays === undefined) throw badRequestError('Total number of days is required')
  if (type !== 'additional' && totalDays <= 0) throw badRequestError('Total number of days must be greater than 0')
  if (type === 'additional' && totalDays === 0) throw badRequestError('Total number of days must not be 0')

  const targets: TLeaveAdjustmentTarget[] =
    mode === 'all'
      ? [{ target_type: 'all', target_id: null }]
      : mode === 'department'
      ? departmentIds.map((id) => ({ target_type: 'department', target_id: id }))
      : employeeIds.map((id) => ({ target_type: 'employee', target_id: id }))

  return {
    header: {
      adjustment_type: type,
      target_mode: mode,
      year: isRecurrent ? null : year,
      is_recurrent: isRecurrent ? 1 : 0,
      total_days: roundDays(totalDays),
      start_date: startDate,
      end_date: endDate,
      remarks,
      notify_employees: body.notify_employees ? 1 : 0,
      enable_rollover: type === 'additional' && body.enable_rollover ? 1 : 0,
    },
    policyIds,
    targets,
    departmentIds,
    employeeIds,
    mode,
  }
}

const pairKey = (row: { employee_id: number; policy_id: number }) => `${row.employee_id}-${row.policy_id}`

/** Recalculates the balances of every employee / policy pair touched by an action (blocked days do not change balances) */
const refreshPairs = async (
  type: TLeaveAdjustmentType,
  year: number | null,
  rows: { employee_id: number; policy_id: number }[],
  userId: number | undefined,
  deps: TAdjustmentDeps,
  transaction: Transaction,
) => {
  if (type === 'blocked' || !rows.length) return
  const pairs = [...new Map(rows.map((r) => [pairKey(r), r])).values()]
  const employees = new Map((await deps.requestRepo.getEmployeesForLeave([...new Set(pairs.map((p) => p.employee_id))], transaction)).map((e) => [e.id, e]))
  const policies = new Map((await deps.policyRepo.listWithSettings([...new Set(pairs.map((p) => p.policy_id))], transaction, true)).map((p) => [p.id, p]))
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const settings = await loadLeaveSettings(deps.settingRepo, transaction)
  for (const pair of pairs) {
    const employee = employees.get(pair.employee_id)
    const policy = policies.get(pair.policy_id)
    if (!employee || !policy) continue
    await refreshPolicyBalance(
      { employee, policy, year: year ?? currentYear(), statuses, hoursPerDay: settings.hoursPerDay, userId },
      deps,
      transaction,
    )
  }
}

const notifyEmployees = async (
  type: TLeaveAdjustmentType,
  adjustment: Pick<LeaveDayAdjustment, 'id' | 'total_days' | 'start_date' | 'end_date' | 'notify_employees'>,
  employeeIds: number[],
  policies: HrPolicy[],
  userId: number,
  deps: TAdjustmentDeps,
  transaction: Transaction,
) => {
  if (!adjustment.notify_employees) return
  await sendHrNotification(
    {
      eventKey: NOTIFY_EVENTS[type],
      recipientIds: employeeIds,
      entityId: adjustment.id,
      subjectName: LABELS[type],
      modulePath: LEAVE_FRONT_URLS.balances,
      createdBy: userId,
      replacements: {
        '#Days': Number(adjustment.total_days),
        '#PolicyName': policies.map((p) => p.title).join(', '),
        '#StartDate': adjustment.start_date ?? '',
        '#EndDate': adjustment.end_date ?? '',
      },
    },
    deps.notificationRepo,
    transaction,
  )
}

const employeeRowsOf = (employeeIds: number[], policyIds: number[], days: number): TLeaveAdjustmentEmployeeRow[] =>
  employeeIds.flatMap((employeeId) => policyIds.map((policyId) => ({ employee_id: employeeId, policy_id: policyId, days })))

const loadPolicies = async (policyIds: number[], deps: TAdjustmentDeps, transaction: Transaction) => {
  const policies = await deps.policyRepo.listWithSettings(policyIds, transaction, true)
  const missing = policyIds.filter((id) => !policies.some((p) => p.id === id))
  if (missing.length) throw badRequestError(`Invalid leave policy id(s): ${missing.join(', ')}`)
  return policies
}

const saveAdjustment = async (
  type: TLeaveAdjustmentType,
  body: TAdjustmentBody,
  userId: number,
  deps: TAdjustmentDeps,
  transaction: Transaction,
  options: { id?: number; bulkUploadId?: number } = {},
) => {
  const data = normalizeLeaveAdjustment(type, body)
  const policies = await loadPolicies(data.policyIds, deps, transaction)
  const employeeIds = await deps.adjustmentRepo.resolveEmployees(data.mode, data.departmentIds, data.employeeIds, transaction)
  if (!employeeIds.length) throw badRequestError('No active employee matches the selection')
  if (data.mode === 'employee' && employeeIds.length !== data.employeeIds.length) {
    throw badRequestError('Some of the selected employees are not active')
  }

  let id = options.id
  let previous: LeaveDayAdjustmentEmployee[] = []
  let previousYear: number | null = null
  if (id) {
    const existing = await deps.adjustmentRepo.getSingle(id, type, transaction)
    if (!existing) throw notFoundError(LABELS[type], id)
    previousYear = existing.year
    await deps.adjustmentRepo.update(id, { ...data.header, updated_by: userId }, transaction)
  } else {
    id = (
      await deps.adjustmentRepo.create(
        { ...data.header, ...(options.bulkUploadId ? { target_mode: 'bulk_upload', bulk_upload_id: options.bulkUploadId } : {}), created_by: userId },
        transaction,
      )
    ).id
  }
  await deps.adjustmentRepo.savePolicies(id, data.policyIds, transaction)
  await deps.adjustmentRepo.saveTargets(id, data.targets, userId, transaction)
  const rows = employeeRowsOf(employeeIds, data.policyIds, Number(data.header.total_days))
  previous = await deps.adjustmentRepo.replaceEmployees(id, rows, userId, transaction)

  if (previous.length && previousYear !== data.header.year) await refreshPairs(type, previousYear, previous, userId, deps, transaction)
  await refreshPairs(type, data.header.year ?? null, [...rows, ...previous], userId, deps, transaction)
  await notifyEmployees(type, { id, total_days: Number(data.header.total_days), start_date: data.header.start_date ?? null, end_date: data.header.end_date ?? null, notify_employees: data.header.notify_employees ?? 0 }, employeeIds, policies, userId, deps, transaction)
  return { success: true, id, employees: employeeIds.length }
}

export const leaveAdjustmentCreateUseCase = (type: TLeaveAdjustmentType, body: TAdjustmentBody, userId: number, deps: TAdjustmentDeps, transaction: Transaction) =>
  saveAdjustment(type, body, userId, deps, transaction)

export const leaveAdjustmentEditUseCase = (type: TLeaveAdjustmentType, id: number, body: TAdjustmentBody, userId: number, deps: TAdjustmentDeps, transaction: Transaction) =>
  saveAdjustment(type, body, userId, deps, transaction, { id })

export const leaveAdjustmentDeleteUseCase = async (type: TLeaveAdjustmentType, id: number, userId: number, deps: TAdjustmentDeps, transaction: Transaction) => {
  const existing = await deps.adjustmentRepo.getSingle(id, type, transaction)
  if (!existing) throw notFoundError(LABELS[type], id)
  const rows = await deps.adjustmentRepo.deactivate(id, userId, transaction)
  await refreshPairs(type, existing.year, rows, userId, deps, transaction)
  return { success: true }
}

export const getLeaveAdjustmentUseCase = async (type: TLeaveAdjustmentType, id: number, deps: Pick<TAdjustmentDeps, 'adjustmentRepo'>, transaction: Transaction) => {
  const adjustment = await deps.adjustmentRepo.getSingle(id, type, transaction)
  if (!adjustment) throw notFoundError(LABELS[type], id)
  return adjustment
}

/** Bulk Actions on list rows (delete removes the days of the selected employees) */
export const leaveAdjustmentBulkActionUseCase = async (
  type: TLeaveAdjustmentType,
  body: PostApiV1HrmsLeaveAdditionalDaysBulkActionBody,
  userId: number,
  deps: TAdjustmentDeps,
  transaction: Transaction,
) => {
  const rows = await deps.adjustmentRepo.findEmployeeRows([...new Set(body.ids)], type, transaction)
  if (!rows.length) throw badRequestError('No active rows selected')
  await deps.adjustmentRepo.deactivateEmployeeRows(rows.map((r) => r.id), transaction)
  const byYear = new Map<number | null, LeaveDayAdjustmentEmployee[]>()
  rows.forEach((row) => byYear.set(row.adjustment.year, [...(byYear.get(row.adjustment.year) ?? []), row]))
  for (const [year, yearRows] of byYear) await refreshPairs(type, year, yearRows, userId, deps, transaction)
  return { success: true, affected: rows.length }
}

/** List per employee: Name & ID, Year, Total Days, Remark, Leave Policy, Date Added */
export const leaveAdjustmentListUseCase = async (
  type: TLeaveAdjustmentType,
  query: TPaged<GetApiV1HrmsLeaveReservedDaysParams>,
  deps: Pick<TAdjustmentDeps, 'adjustmentRepo'>,
  transaction: Transaction,
) => {
  const parsedSearch: SearchParams = query.searchQuery ? JSON.parse(query.searchQuery) : {}
  const multipleSort: TSort = query.sortDirection ? JSON.parse(query.sortDirection) : [['created_at', 'DESC']]
  const conditions: WhereOptions[] = [{ is_active: 1 }]
  if (query.employee_id) conditions.push({ employee_id: query.employee_id })
  if (query.policy_id) conditions.push({ policy_id: query.policy_id })
  if (query.year) conditions.push({ '$adjustment.year$': query.year })
  if (query.search) {
    conditions.push({
      [Op.or]: [
        { '$employee.employee_name$': { [Op.like]: `%${query.search}%` } },
        { '$employee.code$': { [Op.like]: `%${query.search}%` } },
        { '$adjustment.remarks$': { [Op.like]: `%${query.search}%` } },
      ],
    })
  }
  const include = [
    {
      model: leaveDayAdjustmentData.leaveDayAdjustment,
      as: 'adjustment',
      required: true,
      where: { adjustment_type: type, is_active: 1 },
      attributes: ['id', 'adjustment_type', 'target_mode', 'year', 'is_recurrent', 'total_days', 'start_date', 'end_date', 'remarks', 'notify_employees', 'enable_rollover', 'created_at'],
    },
    { model: leaveDayAdjustmentData.employee, as: 'employee', attributes: ['id', 'code', 'employee_name', 'profile_image'] },
    { model: leaveDayAdjustmentData.hrPolicy, as: 'policy', attributes: ['id', 'title'] },
  ] as TModuleIncludedWithNested<TModelsArray>
  const result = await searchSortAndPaginate(
    parsedSearch,
    query.page,
    query.pageSize,
    multipleSort,
    Object.keys(leaveDayAdjustmentData.leaveDayAdjustmentEmployee.getAttributes()),
    { list: deps.adjustmentRepo.listEmployeeRows },
    transaction,
    include,
    '',
    '',
    '',
    { [Op.and]: conditions } as unknown as TWhereClause,
  )
  return {
    count: result.count,
    rows: result.rows.map((row: LeaveDayAdjustmentEmployee) => ({
      ...row.toJSON(),
      year_text: row.adjustment?.is_recurrent ? 'Recurrent' : row.adjustment?.year,
      date_added: row.created_at,
    })),
  }
}

/* ------------------------------------ Additional days bulk upload ------------------------------------ */

type TAdditionalColumnKey = 'code' | 'policy' | 'year' | 'total_days' | 'remarks'

export const ADDITIONAL_DAYS_TEMPLATE_FILE_NAME = 'bulk-upload-additional-leave-days-template.csv'

export const ADDITIONAL_DAYS_BULK_COLUMNS: TBulkUploadColumn<TAdditionalColumnKey>[] = [
  { key: 'code', header: 'Employee_Code (Staff ID)', aliases: ['Employee Code', 'Staff ID'], required: true },
  { key: 'policy', header: 'Leave Policy', required: true },
  { key: 'year', header: 'Year (or Recurrent)', aliases: ['Year'], required: true },
  { key: 'total_days', header: 'Total Days', required: true },
  { key: 'remarks', header: 'Remark', aliases: ['Remarks'], required: true },
]

const additionalHeader = (key: TAdditionalColumnKey) => ADDITIONAL_DAYS_BULK_COLUMNS.find((c) => c.key === key)!.header

export const additionalDaysBulkTemplateUseCase = () => ({
  fileName: ADDITIONAL_DAYS_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(ADDITIONAL_DAYS_BULK_COLUMNS),
})

/** Bulk upload additional days: one action per valid row (target_mode = bulk_upload), logged in hr_bulk_upload_logs */
export const additionalDaysBulkUploadUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; userId: number },
  deps: TAdjustmentDeps,
  transaction: Transaction,
) => {
  const moduleId = await deps.adjustmentRepo.findModuleIdByCode(LEAVE_MODULE_CODES.adjustment, transaction)
  if (!moduleId) throw badRequestError(`Module ${LEAVE_MODULE_CODES.adjustment} is not configured`)
  const rows = await parseBulkUploadFile(file, ADDITIONAL_DAYS_BULK_COLUMNS)
  const codes = [...new Set(rows.map((r) => bulkCell.text(r.values.code, additionalHeader('code'))).filter((c): c is string => Boolean(c)))]
  const employees = new Map((await deps.requestRepo.findEmployeesByCodes(codes, transaction)).map((e: TLeaveEmployee) => [e.code.toLowerCase(), e]))
  const policies = new Map((await deps.policyRepo.listWithSettings(null, transaction)).map((p) => [p.title.toLowerCase(), p]))

  const mapRow = (row: TBulkUploadRow<TAdditionalColumnKey>) => {
    const { values } = row
    const code = bulkCell.text(values.code, additionalHeader('code'), true)!
    const employee = employees.get(code.toLowerCase())
    if (!employee || !employee.is_active) throw new BulkUploadRowError('Active employee not found for this employee code', additionalHeader('code'), code)
    const policyName = bulkCell.text(values.policy, additionalHeader('policy'), true)!
    const policy = policies.get(policyName.toLowerCase())
    if (!policy) throw new BulkUploadRowError('Active leave policy not found', additionalHeader('policy'), policyName)
    const yearText = bulkCell.text(values.year, additionalHeader('year'), true)!
    const isRecurrent = yearText.toLowerCase() === 'recurrent'
    const year = isRecurrent ? null : Number(yearText)
    if (!isRecurrent && !(Number.isInteger(year) && year! >= 2000 && year! <= 2100)) {
      throw new BulkUploadRowError('Year must be a year (e.g. 2026) or Recurrent', additionalHeader('year'), yearText)
    }
    const totalDays = bulkCell.number(values.total_days, additionalHeader('total_days'), true)!
    if (totalDays === 0) throw new BulkUploadRowError('Total Days must not be 0', additionalHeader('total_days'), values.total_days)
    const body: PostApiV1HrmsLeaveAdditionalDaysBody = {
      target_mode: 'employee',
      employee_ids: [employee.id],
      policy_ids: [policy.id],
      year,
      is_recurrent: (isRecurrent ? 1 : 0) as PostApiV1HrmsLeaveAdditionalDaysBody['is_recurrent'],
      total_days: totalDays,
      remarks: bulkCell.text(values.remarks, additionalHeader('remarks'), true)!,
    }
    return body
  }

  const log = await deps.requestRepo.createBulkUploadLog(
    { module_id: moduleId, upload_type: 'additional_leave_days', file_name: file?.originalname ?? 'additional-leave-days.csv', total_rows: rows.length, status: 'uploaded', created_by: options.userId },
    transaction,
  )
  const result = await processBulkUpload({
    rows,
    mapRow,
    dryRun: options.dryRun,
    persistRow: async ({ data }) => {
      await saveAdjustment('additional', data, options.userId, deps, transaction, { bulkUploadId: log.id })
    },
  })
  await deps.requestRepo.updateBulkUploadLog(
    log.id,
    { success_rows: result.success_count, failed_rows: result.failed_count, status: options.dryRun ? 'validated' : 'processed' },
    transaction,
  )
  return { ...result, upload_id: log.id }
}
