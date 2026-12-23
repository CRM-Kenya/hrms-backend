import {
  PostApiV1LeaveRequestBody,
  PostApiV1LeaveRequestBodyAirTicketDetailsItem,
  PostApiV1LeaveRequestBodyApproverItem,
  PostApiV1NotificationsBody,
  PutApiV1LeaveRequestIdBody,
  StatusCount,
} from '@/domain/types/models/api.schemas'
import { Op, Transaction, WhereOptions } from 'sequelize'
import { dateFormatDMY } from '@/infrastructure/configs/constants/commonConstant'

import {
  TSort,
  SearchParams,
  TModelsArray,
  TModuleIncludedWithNested,
  TWhereClause,
} from '@/domain/types/globalTypes'
import { searchSortAndPaginate } from '../utils/common/searchSortAndPaginate'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { mySqlLeaveRequestRepoPort } from '../port/mysql/mySqlLeaveRequestRepoPort'
import type { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { mySqlLeaveRequestDataRepository as leaveRequestData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeaveRequestDataRepository'
import { generateWhereClause } from 'test/utils/common'
import { logger } from '@/infrastructure/helpers/logger'
import { uploadFiles } from '../utils/common/uploadsFiles'
import { FRONT_ENDPOINT, leaveRequestCreate } from '../utils/common/moduleConst'
import { notificationCreateUseCase } from './notificationsUseCase'
import { MySqlNotificationsRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationsRepository'
import { MySqlRulesRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlRulesRepository'
import { MySqlEmployeeRepoPort } from '../port/mysql/mySqlEmployeeReferenceRepoPort'
import { mySqlNotificationTemplatesRepoPort } from '../port/mysql/mySqlNotificationTemplatesRepoPort'
import { mySqlLeaveBalanceRepoPort } from '../port/mysql/mySqlLeaveBalanceRepoPort'
import { getDatesBetween, hoursToTimeString } from '../utils/common/date'
import dayjs from 'dayjs'
import {
  PostApiV1HrmsLeaveMyRequestsBody,
  PostApiV1HrmsLeaveMyRequestsCalculateBody,
  PutApiV1HrmsLeaveReliefRequestsIdBody,
  PutApiV1HrmsLeaveRequestsIdReRouteBody,
  PutApiV1HrmsLeaveRequestsIdReliefOfficerBody,
  PutApiV1HrmsLeaveResumptionRequestsIdBody,
  PutApiV1HrmsLeaveMyRequestsIdResumptionBody,
  GetApiV1HrmsLeaveMyApprovalsParams,
  GetApiV1HrmsLeaveReliefRequestsParams,
  GetApiV1HrmsLeaveRequestsParams,
  GetApiV1HrmsLeaveResumptionRequestsParams,
} from '@/domain/types/models/api.schemas'
import { TLeaveEmployee, TLeaveStatusIds } from '../port/mysql/mySqlLeaveRequestRepoPort'
import { mySqlLeavePlanRepoPort } from '../port/mysql/mySqlLeavePlanRepoPort'
import { mySqlLeavePolicyRepoPort } from '../port/mysql/hrms/mySqlLeavePolicyRepoPort'
import { mySqlApprovalRequestRepoPort } from '../port/mysql/hrms/mySqlApprovalRequestRepoPort'
import { mySqlHrNotificationRepoPort } from '../port/mysql/hrms/mySqlHrNotificationRepoPort'
import { mySqlLeaveSettingRepoPort } from '../port/mysql/hrms/mySqlLeaveSettingRepoPort'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import type { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import {
  calculateLeavePeriod,
  checkLeaveEligibility,
  countChargeableDays,
  dateRangesOverlap,
  hoursToDays,
  LeaveRuleError,
  nextWorkingDay,
  roundDays,
  TLeaveCalendar,
  toIsoDate,
} from '../utils/common/leaveCalculationUtils'
import {
  buildBalanceSnapshot,
  eligibleLeavePolicies,
  leaveDaysOf,
  refreshPolicyBalance,
  TPolicyBalanceSnapshot,
} from './leaveBalanceUseCase'
import {
  approveStep,
  cancelApproval,
  collectDueReminders,
  declineStep,
  describeApprovalStatus,
  getApprovalDetails,
  listMyPendingApprovals,
  nudgeApprover,
  rerouteStep,
  startApproval,
  stepLabel,
  TApprovalOutcome,
} from './hrms/approvalEngine'
import { resolveApprovalWorkflow } from './hrms/approvalRoutingUseCase'
import { sendHrNotification } from './hrms/hrNotificationUseCase'
import { loadLeaveSettings, TLeaveSettings } from './hrms/leaveSettingUseCase'
import {
  badRequestError,
  forbiddenError,
  LEAVE_ENTITY,
  LEAVE_EVENTS,
  LEAVE_FRONT_URLS,
  LEAVE_MODULE_CODES,
  notFoundError,
  withLeaveRules,
  TPaged,
} from './hrms/leaveCommon'
import {
  BulkUploadRowError,
  buildBulkUploadTemplateCsv,
  bulkCell,
  parseBulkUploadFile,
  processBulkUpload,
} from '../services/bulkUpload/bulkUploadService'
import { TBulkUploadColumn, TBulkUploadFile, TBulkUploadRow } from '../services/bulkUpload/bulkUploadTypes'
import path from 'path'

export const leaveReqCreateUseCase = async (
  input: PostApiV1LeaveRequestBody,
  requestRepo: Pick<
    mySqlLeaveRequestRepoPort<Transaction>,
    'create' | 'createAirTicket' | 'createQueryApprover'
  >,
  image: any,
  transaction: Transaction,
  employeeRepo: Pick<
    MySqlEmployeeRepoPort<Transaction>,
    'getEmployeeName'
  >,
  notificationRepo: Pick<
    mySqlNotificationTemplatesRepoPort<Transaction>,
    'getTemplate'
  >,
) => {
  // 🔹 employee
  const emp = await employeeRepo.getEmployeeName(input.emp_id!, transaction)
  if (!emp) throw new Error('Employee not found')

  const supId = emp.emp_direct_supervisor_name_id
  const directHR = [260].includes(Number(supId))

  // 🔹 backend override (same rule)
  if (directHR) {
    input.status_by_supervisor = 3
    input.status_by_hr = 1
  }

  // 🔹 create
  input.code = await getNextCode()
  const leaveRequestID = await requestRepo.create(input, transaction)
  if (!leaveRequestID) return { message: 'There is no such Request' }

  // 🔹 air tickets
  if (input.air_ticket_details?.length) {
    await requestRepo.createAirTicket(
      input.air_ticket_details,
      leaveRequestID,
      transaction,
    )
  }

  // 🔹 files
  const files = image?.files || []
  if (files.length) {
    await uploadFiles({
      files,
      entityId: leaveRequestID,
      entityCode: input.code,
      entityType: 'leaveRequest',
      model: leaveRequestData.assignLeaveRequestAttachment,
    })
  }

  // 🔹 template + message
  const template = await notificationRepo.getTemplate(
    14,
    'create',
    transaction,
    null,
  )

  const message =
    template?.template?.replace('#UserName', emp.employee_name) || ''

  // 🔹 approver ids (HR or Supervisor)
  let approverIds: number[] = []
  let notifyExtra: any = {}

  if (directHR) {
    const hrs = await leaveRequestData.employee.findAll({
      where: { emp_department_id: 9, is_active: 1 },
      attributes: ['id'],
      transaction,
    })
    approverIds = hrs.map((x) => x.id)
    notifyExtra.hr_employee = approverIds
  } else if (supId) {
    approverIds = [supId]
    notifyExtra.reporting_manager = supId
  }
  const headerMessage = template?.header_message.replace(
    '#UserName',
    emp?.employee_name || '',
  )

  // 🔹 notification (single place — clean)
  await notificationCreateUseCase(
    {
      template_id: template?.id,
      created_by: input.emp_id,
      entity_id: leaveRequestID,
      code: input.code,
      customer_name: emp.employee_name,
      module_url: `${FRONT_ENDPOINT}/${leaveRequestCreate}`,
      header_message: headerMessage,
      message,
      status: 'Pending',
      is_active: 1,
      ...notifyExtra,
    },
    MySqlNotificationsRepository,
    transaction,
    MySqlRulesRepository,
  )

  // 🔹 approver rows
  if (approverIds.length) {
    const approvers: PostApiV1LeaveRequestBodyApproverItem[] = approverIds.map(
      (id) => ({
        approver_id: id,
        is_active: 0,
        leave_req_id: leaveRequestID,
      }),
    )

    await requestRepo.createQueryApprover(
      approvers,
      leaveRequestID,
      transaction,
    )
  }

  return { success: true, id: leaveRequestID }
}

export const leaveReqEditUseCase = async (
  id: number,
  input: PutApiV1LeaveRequestIdBody,
  requestRepo: Pick<
    mySqlLeaveRequestRepoPort<Transaction>,
    'edit' | 'editAirTicket' | 'createQueryApprover' | 'updateQueryApprover'
  >,
  image: any,
  transaction: Transaction,
  employeeRepo: Pick<
    MySqlEmployeeRepoPort<Transaction>,
   
    | 'getEmployeeName'
    | 'getEmployeeDepartmentHead'
    | 'getEmployeeDepartmentIncharge'
  >,
  notificationRepo: Pick<
    mySqlNotificationTemplatesRepoPort<Transaction>,
    'getTemplate'
  >,
  leaveBalanceRepo?: Pick<
    mySqlLeaveBalanceRepoPort<Transaction>,
    'getByEmployeeId' | 'deductBalance'
  >,
) => {
  // B107: policy based requests are approved through the approval workflow, not through this endpoint
  const current = await leaveRequestData.leaveRequest.findOne({ where: { id }, attributes: ['id', 'policy_id'], transaction })
  if (current?.policy_id) {
    throw badRequestError('Policy based leave requests are approved with /api/v1/hrms/leave/requests/{id}/approve or decline')
  }

  // 🔹 edit main + air ticket (same order)
  const editReq = await requestRepo.edit(id, input, transaction)
  const editAir = input.air_ticket_details
    ? await requestRepo.editAirTicket(id, input.air_ticket_details, transaction)
    : []

  const leaveRequest = await leaveRequestData.leaveRequest.findOne({ where: { id } })
  const code = leaveRequest?.code || ''

  // 🔹 files
  const files = image?.files || []
  if (files.length) {
    await uploadFiles({
      files,
      entityId: id,
      entityCode: code,
      entityType: 'leaveRequest',
      model: leaveRequestData.assignLeaveRequestAttachment,
    })
  }

  await Promise.all([editReq, editAir])

  // 🔹 refresh
  const updated = await leaveRequestData.leaveRequest.findOne({ where: { id }, transaction })

  // =============================
  // balance deduction (UNCHANGED)
  // =============================
  const updatedLeaveRequest = await leaveRequestData.leaveRequest.findOne({
    where: { id },
    transaction,
  })

  if (updatedLeaveRequest && leaveBalanceRepo) {
    const isApproved =
      input.status_id === 3 || updatedLeaveRequest.status_id === 3
    const isAnnualLeave = updatedLeaveRequest.req_type_id === 1

    if (isApproved && isAnnualLeave) {
      // Annual leave approved - deduct from balance
      const empId = updatedLeaveRequest.emp_id
      const daysToDeduct = updatedLeaveRequest.total_days || 0

      if (empId && daysToDeduct > 0) {
        try {
          const { deductLeaveBalanceUseCase } = await import(
            './leaveBalanceUseCase'
          )
          await deductLeaveBalanceUseCase(
            empId,
            daysToDeduct,
            input.updated_by,
            leaveBalanceRepo,
            transaction,
          )
        } catch (error) {
          // If balance deduction fails, log but don't block the approval
          logger.error('Failed to deduct leave balance:', error)
          // Optionally, you can throw the error to block approval if balance is insufficient
          // throw error
        }
      }
    }
  }

  let notificationInput: PostApiV1NotificationsBody | null = null

  // =============================
  // employee + director flag (same logic)
  // =============================
  const empId = input.emp_id ?? leaveRequest?.emp_id
  if (!empId) throw new Error('Employee ID not found')

  const empRow = await leaveRequestData.employee.findByPk(empId)
  if (!empRow) throw new Error('Employee not found')

  const isDirectorSup = [31, 3].includes(
    Number(empRow.emp_direct_supervisor_name_id),
  )

  // =====================================================
  // CASE 1 — Supervisor Approved → HR (UNCHANGED)
  // =====================================================
  if (
    !isDirectorSup &&
    input.status_by_supervisor == 3 &&
    input.approved_by_supervisor
  ) {
    await requestRepo.updateQueryApprover(id, transaction)

    const hrEmployees = await leaveRequestData.employee.findAll({
      where: { emp_department_id: 9, is_active: 1 },
      attributes: ['id'],
    })

    const employeeIdsArray = hrEmployees.map((emp: { id: number }) => emp.id)

    const template = await notificationRepo.getTemplate(
      14,
      'review',
      transaction,
      null,
    )

    const employeeName = await employeeRepo.getEmployeeName(empId, transaction)
    const userName = await employeeRepo.getEmployeeName(
      input.approved_by_supervisor,
      transaction,
    )

    const headerMessage = template?.header_message.replace(
      '#UserName',
      userName?.employee_name || '',
    )

    const newMessage = template?.template
      ? template.template
          .replace('#UserName', userName?.employee_name || '')
          .replace('#EmployeeName', employeeName?.employee_name || '')
      : ''

    notificationInput = {
      template_id: template?.id,
      created_by: empId,
      hr_employee: employeeIdsArray,
      code,
      customer_name: employeeName?.employee_name || '',
      entity_id: id,
      module_url: `${FRONT_ENDPOINT}/${leaveRequestCreate}`,
      header_message: headerMessage,
      message: newMessage,
      status: 'Pending',
      is_active: 1,
    }

    if (employeeIdsArray.length) {
      await requestRepo.createQueryApprover(
        employeeIdsArray.map((x) => ({
          approver_id: x,
          is_active: 0,
          leave_req_id: id,
        })),
        id,
        transaction,
      )
    }
  }

  // =====================================================
  // CASE 2 — HR Approved → Manager (UNCHANGED)
  // =====================================================
  else if (input.status_by_hr == 3 && input.approved_by_hr) {
    await requestRepo.updateQueryApprover(id, transaction)
    const template = await notificationRepo.getTemplate(
      14,
      'review',
      transaction,
      null,
    )

    const employee = await employeeRepo.getEmployeeName(empId, transaction)
    const hrUser = await employeeRepo.getEmployeeName(
      input.approved_by_hr,
      transaction,
    )

    if (!employee?.emp_department_id) throw new Error('Dept missing')

    // get managers
    const heads = await employeeRepo.getEmployeeDepartmentHead(
      employee.emp_department_id,
      transaction,
    )
    const incharge = heads?.length
      ? heads.map((x) => x.incharge_id)
      : (
          await employeeRepo.getEmployeeDepartmentIncharge(
            employee.emp_department_id,
            transaction,
          )
        )?.map((x) => x.employee_id) || []

    const supId = employee.emp_direct_supervisor_name_id
    const isDirectorSup = [260].includes(Number(supId))

    const managerIds = [
      ...new Set([
        ...incharge.filter(
          (x) => x !== empId && (isDirectorSup || x !== supId),
        ),
        3,
        31,
      ]),
    ]
    notificationInput = {
      template_id: template?.id,
      created_by: empId,
      manage_partner: managerIds,
      code,
      customer_name: employee.employee_name,
      entity_id: id,
      module_url: `${FRONT_ENDPOINT}/${leaveRequestCreate}`,
      header_message:
        template?.header_message?.replace(
          '#UserName',
          hrUser?.employee_name || ''
        ) || '',
      message:
        template?.template
          ?.replace('#UserName', hrUser?.employee_name || '')
          ?.replace('#EmployeeName', employee.employee_name) || '',
      status: 'Pending',
      is_active: 1,
    }

    if (managerIds.length) {
      await requestRepo.createQueryApprover(
        managerIds.map((x) => ({
          approver_id: x,
          is_active: 0,
          leave_req_id: id,
        })),
        id,
        transaction,
      )
    }
  }

  // =====================================================
  // CASE 3 — Manager Approved → Timesheet (UNTOUCHED)
  // =====================================================
  else if (
    input.status_by_manager == 3 &&
    input.approved_by_manager &&
    updated
  ) {
    await requestRepo.updateQueryApprover(id, transaction)

    // =====================================
    // 🔹 AUTO TIMESHEET OFF DUTY FROM LEAVE
    // =====================================

    if (!updatedLeaveRequest) {
      return { success: true }
    }
    const LEAVE_TO_OFFDUTY_MAP: Record<number, number> = {
      1: 2, // Annual → Annual
      2: 3, // Marriage → Casual
      3: 5, // Sick → Illness
      4: 7, // Unpaid → Leave Without Pay
      5: 3, // Death family → Casual
      6: 4, // Study → Study & Exam
      7: 6, // Maternity → Maternity
      8: 3, // Birth child → Casual
      9: 3, // Death spouse → Casual
      10: 2, // Hajj → Annual
    }
    const empId = updatedLeaveRequest.emp_id
    if (!empId) return { success: true }

    // 🔹 map leave type → off duty type
    const offDutyId = LEAVE_TO_OFFDUTY_MAP[updatedLeaveRequest.req_type_id] ?? 3

    // 🔹 prevent duplicate auto-create for same leave
    const existingAuto = await leaveRequestData.timesheetOffDuty.findOne({
      where: {
        employee_id: empId,
        off_duty_id: offDutyId,
        created_by: input.updated_by,
      },
      transaction,
    })

    if (existingAuto) {
      return { success: true }
    }

    const start = new Date(updatedLeaveRequest.from_date)
    const end = new Date(updatedLeaveRequest.to_date)

    const dates = getDatesBetween(start, end)

    let totalHours = 0

    const offDutyDateRows = dates.map((date, index) => {
      let hrs = 8

      const first = index === 0
      const last = index === dates.length - 1

      // single-day leave
      if (dates.length === 1) {
        if (
          updatedLeaveRequest.start_half_day ||
          updatedLeaveRequest.end_half_day
        ) {
          hrs = 4
        }
      } else {
        if (first && updatedLeaveRequest.start_half_day) hrs = 4
        if (last && updatedLeaveRequest.end_half_day) hrs = 4
      }

      totalHours += hrs

      return {
        off_duty_date: date,
        hours: hoursToTimeString(hrs),
        created_by: input.updated_by,
        updated_by: input.updated_by,
      }
    })

    // 🔹 create parent off-duty row
    const offDutyParent = await leaveRequestData.timesheetOffDuty.create(
      {
        off_duty_id: offDutyId,
        employee_id: empId,
        status_id: 3, // ⚠️ set correct timesheet status id (approved/draft)
        total_hrs: hoursToTimeString(totalHours),
        created_by: input.updated_by,
        updated_by: input.updated_by,
      },
      { transaction },
    )

    // 🔹 bulk insert date rows
    await leaveRequestData.tSOffDutyDate.bulkCreate(
      offDutyDateRows.map((r) => ({
        timesheet_id: offDutyParent.id,
        off_duty_date: r.off_duty_date,
        hours: r.hours,
        created_by: r.created_by,
        updated_by: r.updated_by,
      })),
      { transaction },
    )

    const template = await notificationRepo.getTemplate(
      14,
      'approved',
      transaction,
      null,
    )

    const employee = await employeeRepo.getEmployeeName(empId, transaction)
    const hrUser = await employeeRepo.getEmployeeName(
      input.approved_by_manager,
      transaction,
    )

    if (!employee?.emp_department_id) throw new Error('Dept missing')

    notificationInput = {
      template_id: template?.id,
      created_by: empId,
      team_member: [empId],
      code,
      customer_name: employee.employee_name,
      entity_id: id,
      module_url: `${FRONT_ENDPOINT}/${leaveRequestCreate}`,
      header_message: template?.header_message?.replace(
        '#UserName',
        hrUser?.employee_name || '',
      ),
      message:
        template?.template
          ?.replace('#UserName', hrUser?.employee_name || '')
          ?.replace('#EmployeeName', employee.employee_name) || '',
      status: 'Pending',
      is_active: 1,
    }
  }

  if (notificationInput) {
    await notificationCreateUseCase(
      notificationInput,
      MySqlNotificationsRepository,
      transaction,
      MySqlRulesRepository,
    )
  }

  return { success: true }
}

export const leaveReqListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  requestRepo: Pick<mySqlLeaveRequestRepoPort<Transaction>, 'list'>,
  start_date: string,
  end_date: string,
  transaction: Transaction,
  empId?: number,
  approver_id?: number,
) => {
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  const date_field = 'created_at'
  const whereClause: any = {
    [Op.and]: [],
  }
  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

  const updatedList: string[] = Object.keys(leaveRequestData.leaveRequest.getAttributes())

  const models: TModelsArray[] = []

  let include: TModuleIncludedWithNested<TModelsArray> = []

  const requestTypeWhereClause = generateWhereClause(
    'name',
    parsedSearch?.requestType,
  )
  const statusBySupervisorWhereClause = generateWhereClause(
    'name',
    parsedSearch?.statusBySupervisor,
  )
  const statusByManagerWhereClause = generateWhereClause(
    'name',
    parsedSearch?.statusByManager,
  )
  const statusByHrWhereClause = generateWhereClause(
    'name',
    parsedSearch?.statusByHr,
  )
  const statusWhereClause = generateWhereClause(
    'name',
    parsedSearch?.statusName,
  )
  const departmentWhereClause = parsedSearch?.departmentName
    ? {
        name: {
          [Op.like]: `%${parsedSearch.departmentName}%`,
        },
      }
    : undefined

  const designationWhereClause = parsedSearch?.designationName
    ? {
        name: {
          [Op.like]: `%${parsedSearch.designationName}%`,
        },
      }
    : undefined

  // Employee filter
  const employeeWhere: any = { [Op.and]: [] }
  if (empId) {
    employeeWhere[Op.and].push({ id: empId })
  }

  if (approver_id) {
    include.push({
      model: leaveRequestData.leaveReqApprover,
      as: 'leaveReqApprover',
      attributes: ['id', 'approver_id', 'leave_req_id', 'is_active'],
      required: true, // INNER JOIN → only approver records
      where: {
        approver_id: approver_id,
        // is_active: 1, // pending approvals only
      },
    })
  }

  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }

  include.push(
    {
      model: leaveRequestData.employee,
      as: 'employee',
      attributes: [
        'id',
        'employee_name',
        'emp_designation_id',
        'emp_designation_id',
        'emp_direct_supervisor_name_id',
        'emp_department_id',
      ],
      where: employeeWhere,
      include: [
        {
          model: leaveRequestData.designation,
          as: 'empDesignation',
          attributes: ['id', 'name'],
          ...(designationWhereClause && { where: designationWhereClause }),
        },
        {
          model: leaveRequestData.department,
          as: 'empDepartment',
          attributes: ['id', 'name'],
          ...(departmentWhereClause && { where: departmentWhereClause }),
        },
      ],
    },
    {
      model: leaveRequestData.employee,
      as: 'approvedByHr',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leaveRequestData.employee,
      as: 'approvedBySupervisor',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leaveRequestData.employee,
      as: 'approvedByManager',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leaveRequestData.mLeaveRequestType,
      as: 'requestType',
      attributes: ['id', 'name'],
      ...(requestTypeWhereClause && { where: requestTypeWhereClause }),
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'statusBySupervisor',
      attributes: ['id', 'name'],
      ...(statusBySupervisorWhereClause && {
        where: statusBySupervisorWhereClause,
      }),
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'statusByManager',
      attributes: ['id', 'name'],
      ...(statusByManagerWhereClause && { where: statusByManagerWhereClause }),
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'status',
      attributes: ['id', 'name'],
      ...(statusWhereClause && { where: statusWhereClause }),
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'statusByHr',
      attributes: ['id', 'name'],
      ...(statusByHrWhereClause && { where: statusByHrWhereClause }),
    },
    {
      model: leaveRequestData.airTicketDetails,
      attributes: ['ticket_by', 'ticket_for'],
      as: 'airTicketDetails',
    },
  )

  if (parsedSearch?.search) {
    const globalSearchCondition = {
      [Op.or]: [
        ...updatedList.map((column) => ({
          [column]: { [Op.like]: `%${parsedSearch.search}%` },
        })),
        {
          '$status.name$': {
            [Op.like]: `%${parsedSearch.search}%`,
          },
        },
        {
          '$employee.employee_name$': {
            [Op.like]: `%${parsedSearch.search}%`,
          },
        },
        {
          '$requestType.name$': {
            [Op.like]: `%${parsedSearch.search}%`,
          },
        },
        {
          '$employee.empDepartment.name$': {
            [Op.like]: `%${parsedSearch.search}%`,
          },
        },
        {
          '$employee.empDesignation.name$': {
            [Op.like]: `%${parsedSearch.search}%`,
          },
        },
      ],
    }
    whereClause[Op.and].push(globalSearchCondition)
  }
  const result = await searchSortAndPaginate(
    parsedSearch,
    page,
    pageSize,
    multipleSort,
    updatedList,
    requestRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )
  return result
}

export const getSingleRequestUseCase = async (
  id: number,
  queryRepo: Pick<mySqlLeaveRequestRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const models: TModelsArray[] = [leaveRequestData.mLeaveRequestType]
  let include: TModuleIncludedWithNested<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }
  include.push({
    model: leaveRequestData.employee,
    as: 'employee',
    attributes: [
      'id',
      'employee_name',
      'emp_comm_business_email',
      'emp_comm_home_address',
      'code',
      'emp_comm_tel_number',
    ],
    include: [
      {
        model: leaveRequestData.department,
        attributes: ['id', 'name'],
      },
    ],
  })

  include.push(
    {
      model: leaveRequestData.employee,
      as: 'approvedByHr',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leaveRequestData.employee,
      as: 'approvedBySupervisor',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leaveRequestData.employee,
      as: 'approvedByManager',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'statusBySupervisor',
      attributes: ['id', 'name'],
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'statusByManager',
      attributes: ['id', 'name'],
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'statusByHr',
      attributes: ['id', 'name'],
    },
    {
      model: leaveRequestData.mLeaveStatus,
      as: 'status',
      attributes: ['id', 'name'],
    },
    {
      model: leaveRequestData.leaveReqApprover,
      as: 'leaveReqApprover',
      required: false,
      where: { is_active: 0 },
      attributes: ['id', 'approver_id', 'leave_req_id', 'is_active'],
    },
  )
  const query = await queryRepo.getSingle(id, include, transaction)
  return query || 'Not found with this id'
}

export const getLeaveRequestCountsUseCase = async (
  requestRepo: Pick<mySqlLeaveRequestRepoPort<Transaction>, 'getStatusCounts'>,
  transaction: Transaction,
  emp_id: number,
  start_date?: Date,
  end_date?: Date,
): Promise<StatusCount[]> => {
  return await requestRepo.getStatusCounts(
    transaction,
    emp_id,
    start_date,
    end_date,
  )
}

const getNextCode = async (): Promise<string> => {
  const latestCode = await leaveRequestData.leaveRequest.findOne({
    order: [['code', 'DESC']],
  })
  const nextCodeNumber = latestCode ? parseInt(latestCode.code) + 1 : 1
  const nextCode = nextCodeNumber.toString().padStart(5, '0')

  return nextCode
}
export const getAllLeaveRequest = async (
  leaveRequestRepo: Pick<
    mySqlLeaveRequestRepoPort<Transaction>,
    'getAllLeaveRequests'
  >,
  emp_id: number,
  start_date: string,
  end_date: string,
  transaction: Transaction,
): Promise<any> => {
  const leaveRequests = await leaveRequestRepo.getAllLeaveRequests(
    emp_id,
    start_date,
    end_date,
    transaction,
  )

  return leaveRequests
}

/* ================================================================================================
 * B107 Policy based leave requests (HRMS /api/v1/hrms/leave)
 * Old CRM requests (policy_id NULL) keep the supervisor / HR / manager flow above.
 * ================================================================================================ */

export type TLeaveDeps = {
  requestRepo: mySqlLeaveRequestRepoPort<Transaction>
  balanceRepo: mySqlLeaveBalanceRepoPort<Transaction>
  policyRepo: mySqlLeavePolicyRepoPort<Transaction>
  approvalRepo: mySqlApprovalRequestRepoPort<Transaction>
  notificationRepo: mySqlHrNotificationRepoPort<Transaction>
  settingRepo: mySqlLeaveSettingRepoPort<Transaction>
  planRepo: Pick<mySqlLeavePlanRepoPort<Transaction>, 'getPlansByIds'>
  accessRepo: TLeaveAccessRepo
}

/** Who may see / act on leave records beyond their own (HRMS admins, line managers) */
export type TLeaveAccessRepo = {
  isHrAdmin: (employeeId: number, transaction: Transaction) => Promise<boolean>
  listDirectReportIds: (managerId: number, transaction: Transaction) => Promise<number[]>
}

export type TApplyLeaveBody = Omit<PostApiV1HrmsLeaveMyRequestsBody, 'files'>

type TLeaveContext = {
  employee: TLeaveEmployee
  policy: HrPolicy
  detail: HrLeavePolicyDetail
  calendar: TLeaveCalendar
  settings: TLeaveSettings
  statuses: TLeaveStatusIds
  today: string
}

type TPolicyRequest = LeaveRequest & { policy: HrPolicy; employee: Employee }

const todayIso = () => dayjs().format('YYYY-MM-DD')
const yearOf = (date: string | Date) => Number(toIsoDate(date).slice(0, 4))

const leaveRules = (detail: HrLeavePolicyDetail) => ({
  countWeekends: Boolean(detail.weekends_count),
  countHolidays: Boolean(detail.public_holidays_count),
})

const loadLeavePolicy = async (policyId: number, deps: Pick<TLeaveDeps, 'policyRepo'>, transaction: Transaction, includeInactive = false) => {
  const [policy] = await deps.policyRepo.listWithSettings([policyId], transaction, includeInactive)
  if (!policy?.leave_detail) throw notFoundError('Leave policy', policyId)
  return policy
}

const loadLeaveEmployee = async (employeeId: number, deps: Pick<TLeaveDeps, 'requestRepo'>, transaction: Transaction) => {
  const employee = await deps.requestRepo.getEmployeeForLeave(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  return employee
}

const buildLeaveContext = async (employeeId: number, policyId: number, deps: TLeaveDeps, transaction: Transaction): Promise<TLeaveContext> => {
  const employee = await loadLeaveEmployee(employeeId, deps, transaction)
  const policy = await loadLeavePolicy(policyId, deps, transaction, true)
  return {
    employee,
    policy,
    detail: policy.leave_detail,
    // PENDING CONFIRMATION: region of the employee is not mapped yet, so holidays of every region apply
    calendar: { ...(await deps.requestRepo.getLeaveCalendar(transaction)), locationId: null },
    settings: await loadLeaveSettings(deps.settingRepo, transaction),
    statuses: await deps.requestRepo.getLeaveStatuses(transaction),
    today: todayIso(),
  }
}

const eligibilityReasons = (ctx: Pick<TLeaveContext, 'policy' | 'detail' | 'employee' | 'today'>) =>
  checkLeaveEligibility({
    policy: ctx.policy,
    detail: ctx.detail,
    paygradeIds: (ctx.policy.hr_policy_designations ?? []).map((p) => p.designation_id),
    employee: ctx.employee,
    today: ctx.today,
  })

const paygradeSettingOf = (ctx: Pick<TLeaveContext, 'policy' | 'employee'>) =>
  ctx.policy.hr_policy_designations?.find((p) => p.designation_id === ctx.employee.emp_designation_id)

/** Requested duration in days and the leave period (dates use half-day steps) */
const calculatePeriod = (ctx: TLeaveContext, body: PostApiV1HrmsLeaveMyRequestsCalculateBody) =>
  withLeaveRules(() => {
    const unit = body.duration_unit ?? 'days'
    if (unit === 'hours' && !ctx.detail.allow_apply_in_hours) {
      throw new LeaveRuleError('This leave policy does not allow applications in hours')
    }
    const days = unit === 'hours' ? hoursToDays(Number(body.duration), ctx.settings.hoursPerDay) : roundDays(Number(body.duration))
    const period = calculateLeavePeriod(body.start_date, Math.ceil(days * 2) / 2, ctx.calendar, leaveRules(ctx.detail))
    return { days, unit, period }
  })

/** Balance of the policy and year from the stored row (no recalculation) */
const currentBalance = async (ctx: TLeaveContext, year: number, deps: TLeaveDeps, transaction: Transaction) => {
  const row = await deps.balanceRepo.findPolicyBalance(ctx.employee.id, ctx.policy.id, year, transaction)
  const previousRow = row ? null : await deps.balanceRepo.findPolicyBalance(ctx.employee.id, ctx.policy.id, year - 1, transaction)
  return buildBalanceSnapshot({ policy: ctx.policy, employee: ctx.employee, year, today: ctx.today, row, previousRow })
}

/** Accrued policies may allow applying for the not yet accrued part of the entitlement */
const applicableDays = (ctx: TLeaveContext, balance: TPolicyBalanceSnapshot) =>
  ctx.policy.is_accrued && ctx.detail.allow_apply_beyond_accrued
    ? roundDays(balance.available_days + Math.max(balance.entitled_days - balance.accrued_days, 0))
    : balance.available_days

const refreshRequestBalance = async (
  request: Pick<LeaveRequest, 'from_date'> & { employee: TLeaveEmployee | Employee; policy: HrPolicy },
  statuses: TLeaveStatusIds,
  settings: TLeaveSettings,
  userId: number | undefined,
  deps: TLeaveDeps,
  transaction: Transaction,
) =>
  refreshPolicyBalance(
    {
      employee: request.employee as TLeaveEmployee,
      policy: request.policy,
      year: yearOf(request.from_date),
      statuses,
      hoursPerDay: settings.hoursPerDay,
      userId,
    },
    deps,
    transaction,
  )

const employeeNameOf = async (id: number | null | undefined, deps: Pick<TLeaveDeps, 'approvalRepo'>, transaction: Transaction) =>
  id ? (await deps.approvalRepo.getEmployee(id, transaction))?.employee_name ?? '' : ''

const notifyLeave = async (
  eventKey: string,
  recipientIds: (number | null | undefined)[],
  request: Pick<LeaveRequest, 'id' | 'code' | 'from_date' | 'to_date' | 'duration' | 'duration_unit' | 'total_days'> & {
    employee?: { employee_name: string } | null
    policy?: { title: string } | null
  },
  actorId: number,
  deps: Pick<TLeaveDeps, 'notificationRepo' | 'approvalRepo'>,
  transaction: Transaction,
  options: { modulePath?: string; extra?: Record<string, string | number | null | undefined> } = {},
) =>
  sendHrNotification(
    {
      eventKey,
      recipientIds,
      entityId: request.id,
      code: request.code,
      subjectName: request.employee?.employee_name,
      modulePath: options.modulePath ?? LEAVE_FRONT_URLS.request,
      createdBy: actorId,
      replacements: {
        '#EmployeeName': request.employee?.employee_name,
        '#UserName': await employeeNameOf(actorId, deps, transaction),
        '#PolicyName': request.policy?.title,
        '#StartDate': toIsoDate(request.from_date),
        '#EndDate': toIsoDate(request.to_date),
        '#Days': leaveDaysOf(request),
        ...options.extra,
      },
    },
    deps.notificationRepo,
    transaction,
  )

/** Relief officer must be active, not the applicant, inside the policy scope and not on leave in the same period */
const validateReliefOfficer = async (
  ctx: Pick<TLeaveContext, 'employee' | 'detail' | 'statuses'>,
  reliefOfficerId: number,
  period: { start_date: string; end_date: string },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  if (ctx.detail.disable_relief_officer) throw badRequestError('Relief officer is disabled for this leave policy')
  if (reliefOfficerId === ctx.employee.id) throw badRequestError('You cannot be your own relief officer')
  const officer = await deps.requestRepo.getEmployeeForLeave(reliefOfficerId, transaction)
  if (!officer || !officer.is_active) throw badRequestError('Relief officer not found')
  if (ctx.detail.relief_officer_scope === 'department' && officer.emp_department_id !== ctx.employee.emp_department_id) {
    throw badRequestError('Relief officer must be from your department')
  }
  // PENDING CONFIRMATION: subsidiary = same company (employees.emp_doc_sponsor_id)
  if (ctx.detail.relief_officer_scope === 'subsidiary' && officer.emp_doc_sponsor_id !== ctx.employee.emp_doc_sponsor_id) {
    throw badRequestError('Relief officer must be from your company')
  }
  const onLeave = await deps.requestRepo.findOverlapping(
    reliefOfficerId,
    period.start_date,
    period.end_date,
    [ctx.statuses.pending, ctx.statuses.approved],
    transaction,
  )
  if (onLeave.length) throw badRequestError('Relief officer is on leave during this period')
  return officer
}

/** Employees who accept / decline the relief officer request (relief officer or the relief officer's line manager) */
const reliefApproverIds = (request: TPolicyRequest) => {
  const mode = request.policy.leave_detail?.relief_officer_approval
  if (mode === 'line_manager') return [request.relief_officer?.emp_direct_supervisor_name_id].filter((id): id is number => Boolean(id))
  return request.relief_officer_id ? [request.relief_officer_id] : []
}

/** Final decision of the approval: status, balance (pending -> used / released), transition log and notification */
const finalizeLeaveDecision = async (
  requestId: number,
  decision: 'approved' | 'rejected',
  actorId: number,
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = (await deps.requestRepo.getRequest(requestId, transaction)) as TPolicyRequest
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const settings = await loadLeaveSettings(deps.settingRepo, transaction)
  const statusId = decision === 'approved' ? statuses.approved : statuses.rejected
  await deps.requestRepo.updateRequest(
    requestId,
    {
      status_id: statusId,
      status_by_supervisor: statusId,
      status_by_manager: statusId,
      // approver columns of the old CRM screens (approved_by_manager = final approver)
      ...(decision === 'approved' ? { approved_by_manager: actorId } : { rejected_by: actorId }),
      updated_by: actorId,
    },
    transaction,
  )
  await deps.requestRepo.logStatusTransition(requestId, request.status?.name ?? 'Pending', decision === 'approved' ? 'Approved' : 'Rejected', actorId, transaction)
  await refreshRequestBalance(request, statuses, settings, actorId, deps, transaction)
  await notifyLeave(decision === 'approved' ? LEAVE_EVENTS.approved : LEAVE_EVENTS.declined, [request.emp_id], request, actorId, deps, transaction, {
    modulePath: LEAVE_FRONT_URLS.myRequests,
  })
}

/** Starts the policy workflow (after the relief officer accepted, when required) */
const startLeaveWorkflow = async (requestId: number, actorId: number, deps: TLeaveDeps, transaction: Transaction) => {
  const request = (await deps.requestRepo.getRequest(requestId, transaction)) as TPolicyRequest
  // routing rules choose the workflow by policy, days, department, paygrade, ...; else the workflow of the policy is used
  const route = await resolveApprovalWorkflow(
    LEAVE_MODULE_CODES.request,
    { employee: request.employee, policyId: request.policy_id, days: request.duration != null ? Number(request.duration) : request.total_days ?? null },
    request.policy.approval_workflow_id,
    transaction,
  )
  if (!route.workflowId) {
    throw badRequestError('No approval workflow is set for this leave and the People & Culture workflow is missing', `Leave policy ${request.policy_id} has no approval workflow, no routing rule matched and the default workflow does not exist`)
  }
  const outcome = await startApproval(
    {
      moduleCode: LEAVE_MODULE_CODES.request,
      entityType: LEAVE_ENTITY.request,
      entityId: requestId,
      workflowId: route.workflowId,
      policyId: request.policy_id,
      requesterId: request.emp_id,
      initiatedBy: actorId,
    },
    deps.approvalRepo,
    transaction,
  )
  await afterApprovalStep(request, outcome, actorId, deps, transaction)
  return { status: outcome.status, currentStep: outcome.currentStep }
}

const afterApprovalStep = async (request: TPolicyRequest, outcome: TApprovalOutcome, actorId: number, deps: TLeaveDeps, transaction: Transaction) => {
  if (outcome.status === 'approved') return finalizeLeaveDecision(request.id, 'approved', actorId, deps, transaction)
  if (outcome.status === 'declined') return finalizeLeaveDecision(request.id, 'rejected', actorId, deps, transaction)
  if (outcome.status === 'pending') {
    await notifyLeave(LEAVE_EVENTS.approvalPending, outcome.notifyIds, request, actorId, deps, transaction)
  }
}

/** Edit of an existing request: the request is left out of the checks and its pending days count as available */
type TEditedRequest = { id: number; existingFiles: number; releasedDays: number }

/** Validates every policy rule of an application. Returns whether the request is backdated. */
const validateLeaveApplication = async (
  ctx: TLeaveContext,
  body: TApplyLeaveBody,
  days: number,
  period: { start_date: string; end_date: string },
  files: Express.Multer.File[],
  deps: TLeaveDeps,
  transaction: Transaction,
  edited?: TEditedRequest,
) => {
  const { policy, detail, employee, statuses, today } = ctx
  const reasons = eligibilityReasons(ctx)
  if (reasons.length) throw badRequestError(reasons.join('. '))

  // PENDING CONFIRMATION: the balance of the dependent policy must be used up first
  if (detail.dependent_policy_id) {
    const dependent = await loadLeavePolicy(detail.dependent_policy_id, deps, transaction, true)
    const dependentBalance = await currentBalance({ ...ctx, policy: dependent, detail: dependent.leave_detail }, yearOf(period.start_date), deps, transaction)
    if (dependentBalance.available_days > 0) throw badRequestError(`Please use up your ${dependent.title} balance first`)
  }

  const isBackdated = period.start_date < today
  if (isBackdated && !detail.allow_backdate) throw badRequestError('This leave policy does not allow backdated requests')
  const noticeDays = paygradeSettingOf(ctx)?.notice_period_days ?? 0
  if (!isBackdated && noticeDays && period.start_date < dayjs(today).add(noticeDays, 'day').format('YYYY-MM-DD')) {
    throw badRequestError(`This leave requires a notice period of ${noticeDays} day(s)`)
  }

  if (yearOf(period.start_date) !== yearOf(period.end_date) && !(policy.is_splittable && detail.allow_span_two_years)) {
    throw badRequestError('A leave application cannot span two years for this leave policy')
  }

  const year = yearOf(period.start_date)
  const activeStatuses = [statuses.pending, statuses.approved]
  // PENDING CONFIRMATION: a non splittable policy is taken in one application per year
  if (!policy.is_splittable && (await deps.requestRepo.countApplications(employee.id, policy.id, `${year}-01-01`, `${year}-12-31`, activeStatuses, transaction, edited?.id))) {
    throw badRequestError('This leave policy is not splittable, you already applied for it this year')
  }
  if (detail.limit_applications && detail.limit_period && detail.limit_count) {
    const start = dayjs(period.start_date).startOf(detail.limit_period === 'monthly' ? 'month' : 'year').format('YYYY-MM-DD')
    const end = dayjs(period.start_date).endOf(detail.limit_period === 'monthly' ? 'month' : 'year').format('YYYY-MM-DD')
    const used = await deps.requestRepo.countApplications(employee.id, policy.id, start, end, activeStatuses, transaction, edited?.id)
    if (used >= detail.limit_count) {
      throw badRequestError(`You can apply for this leave ${detail.limit_count} time(s) per ${detail.limit_period === 'monthly' ? 'month' : 'year'}`)
    }
  }

  const overlapping = await deps.requestRepo.findOverlapping(employee.id, period.start_date, period.end_date, activeStatuses, transaction, edited?.id)
  if (overlapping.length) {
    const first = overlapping[0]!
    throw badRequestError(`You already have a leave request from ${toIsoDate(first.from_date)} to ${toIsoDate(first.to_date)} in this period`)
  }

  const blocked = await deps.requestRepo.findBlockedDays(employee.id, policy.id, period.start_date, period.end_date, transaction)
  if (blocked.length) {
    const first = blocked[0]!
    throw badRequestError(`Leave days from ${first.start_date} to ${first.end_date} are blocked${first.remarks ? `: ${first.remarks}` : ''}`)
  }

  if (detail.require_reason && !body.reason?.trim()) throw badRequestError('Reason for leave is required')
  if (policy.require_proof && !files.length && !edited?.existingFiles) throw badRequestError('Proof is required for this leave policy')
  const invalidFile = files.find((f) => !ctx.settings.documentFormats.includes(path.extname(f.originalname).toLowerCase()))
  if (invalidFile) throw badRequestError(`File type of ${invalidFile.originalname} is not allowed (${ctx.settings.documentFormats.join(', ')})`)
  if (paygradeSettingOf(ctx)?.handover_note_required && !body.handover_note?.trim()) throw badRequestError('Handover note is required')
  if (body.relief_officer_id) await validateReliefOfficer(ctx, body.relief_officer_id, period, deps, transaction)

  const balance = await currentBalance(ctx, year, deps, transaction)
  const available = roundDays(applicableDays(ctx, balance) + (edited?.releasedDays ?? 0))
  if (days > available) throw badRequestError(`Insufficient leave balance. Available: ${available} day(s), requested: ${days} day(s)`)
  return { isBackdated }
}

/** End date, resumption date, working days and the balance after the request */
export const calculateLeaveRequestUseCase = async (
  employeeId: number,
  body: PostApiV1HrmsLeaveMyRequestsCalculateBody,
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const ctx = await buildLeaveContext(employeeId, body.policy_id, deps, transaction)
  const reasons = eligibilityReasons(ctx)
  if (reasons.length) throw badRequestError(reasons.join('. '))
  const { days, unit, period } = calculatePeriod(ctx, body)
  const balance = await currentBalance(ctx, yearOf(period.start_date), deps, transaction)
  // Edit Leave Request: the pending days of the edited request (same policy and year) are available again
  const edited = body.request_id ? await deps.requestRepo.getRequest(body.request_id, transaction) : null
  const releasedDays =
    edited && edited.emp_id === employeeId && edited.status_id === ctx.statuses.pending && edited.policy_id === ctx.policy.id && yearOf(edited.from_date) === yearOf(period.start_date)
      ? leaveDaysOf(edited, ctx.settings.hoursPerDay)
      : 0
  const available = roundDays(applicableDays(ctx, balance) + releasedDays)
  return {
    policy_id: ctx.policy.id,
    start_date: period.start_date,
    end_date: period.end_date,
    resumption_date: period.resumption_date,
    duration: Number(body.duration),
    duration_unit: unit,
    leave_days: days,
    working_days: period.leave_dates.length,
    calendar_days: period.calendar_days,
    leave_dates: period.leave_dates,
    end_half_day: period.end_half_day,
    available_days: available,
    balance_after: roundDays(available - days),
    balance,
  }
}

/**
 * Apply for leave with policy validation. Starts the relief officer approval (when the policy requires it)
 * or the approval workflow of the policy.
 */
export const applyForLeaveUseCase = async (
  input: { employeeId: number; body: TApplyLeaveBody; files?: Express.Multer.File[]; createdBy: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const { employeeId, body, createdBy } = input
  const files = input.files ?? []
  const ctx = await buildLeaveContext(employeeId, body.policy_id, deps, transaction)
  const { days, unit, period } = calculatePeriod(ctx, body)
  const { isBackdated } = await validateLeaveApplication(ctx, body, days, period, files, deps, transaction)

  const reliefApprovalNeeded = Boolean(body.relief_officer_id) && ctx.detail.relief_officer_approval !== 'none'
  const code = await deps.requestRepo.nextCode(transaction)
  const request = await deps.requestRepo.createPolicyRequest(
    {
      emp_id: employeeId,
      req_type_id: ctx.detail.leave_type_id,
      policy_id: ctx.policy.id,
      status_id: ctx.statuses.pending,
      status_by_supervisor: ctx.statuses.pending,
      status_by_manager: ctx.statuses.pending,
      from_date: period.start_date,
      to_date: period.end_date,
      leaving_date: period.start_date,
      joining_date: period.resumption_date,
      total_days: Math.ceil(days),
      duration: Number(body.duration),
      duration_unit: unit,
      end_half_day: period.end_half_day,
      start_half_day: false,
      air_ticket: false,
      include_holiday_weekend: Boolean(ctx.detail.weekends_count || ctx.detail.public_holidays_count),
      reason: body.reason?.trim() ?? '',
      code,
      relief_officer_id: body.relief_officer_id ?? null,
      relief_officer_status: reliefApprovalNeeded ? 'pending' : 'not_required',
      handover_note: body.handover_note?.trim() || null,
      is_backdated: isBackdated ? 1 : 0,
      source: 'application',
      created_by: createdBy,
    },
    transaction,
  )

  if (files.length) {
    await uploadFiles({ files, entityId: request.id, entityCode: code, entityType: 'leaveRequest', model: leaveRequestData.assignLeaveRequestAttachment })
  }
  const balance = await refreshPolicyBalance(
    { employee: ctx.employee, policy: ctx.policy, year: yearOf(period.start_date), statuses: ctx.statuses, hoursPerDay: ctx.settings.hoursPerDay, userId: createdBy },
    deps,
    transaction,
  )

  if (reliefApprovalNeeded) {
    const saved = (await deps.requestRepo.getRequest(request.id, transaction)) as TPolicyRequest
    await notifyLeave(LEAVE_EVENTS.reliefRequest, reliefApproverIds(saved), saved, createdBy, deps, transaction, {
      modulePath: LEAVE_FRONT_URLS.reliefRequests,
    })
    return { success: true, id: request.id, code, status: 'pending_relief_officer', resumption_date: period.resumption_date, balance }
  }
  const workflow = await startLeaveWorkflow(request.id, createdBy, deps, transaction)
  return { success: true, id: request.id, code, status: workflow.status, current_step: workflow.currentStep, resumption_date: period.resumption_date, balance }
}

const loadPolicyRequest = async (id: number, deps: Pick<TLeaveDeps, 'requestRepo'>, transaction: Transaction) => {
  const request = await deps.requestRepo.getRequest(id, transaction)
  if (!request) throw notFoundError('Leave request', id)
  if (!request.policy_id || !request.policy) {
    throw badRequestError('This is an old CRM leave request, use /api/v1/leave-request/{id} to update it')
  }
  return request as TPolicyRequest
}

const ensurePending = (request: LeaveRequest, statuses: TLeaveStatusIds) => {
  if (request.status_id !== statuses.pending) throw badRequestError('Only pending leave requests can be changed')
}

export const approveLeaveRequestUseCase = async (
  id: number,
  input: { actorId: number; comment?: string | null },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  ensurePending(request, await deps.requestRepo.getLeaveStatuses(transaction))
  if (request.relief_officer_status === 'pending') throw badRequestError('The relief officer has not accepted the request yet')
  const outcome = await approveStep({ entityType: LEAVE_ENTITY.request, entityId: id, actorId: input.actorId, comment: input.comment }, deps.approvalRepo, transaction)
  await afterApprovalStep(request, outcome, input.actorId, deps, transaction)
  return { success: true, status: outcome.status, current_step: outcome.currentStep }
}

export const declineLeaveRequestUseCase = async (
  id: number,
  input: { actorId: number; comment?: string | null },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  ensurePending(request, await deps.requestRepo.getLeaveStatuses(transaction))
  const outcome = await declineStep({ entityType: LEAVE_ENTITY.request, entityId: id, actorId: input.actorId, comment: input.comment }, deps.approvalRepo, transaction)
  await afterApprovalStep(request, outcome, input.actorId, deps, transaction)
  return { success: true, status: outcome.status }
}

/** Admin re-routes a pending approval step to another employee and notifies the new approver */
export const rerouteLeaveRequestUseCase = async (
  id: number,
  input: PutApiV1HrmsLeaveRequestsIdReRouteBody & { actorId: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  ensurePending(request, await deps.requestRepo.getLeaveStatuses(transaction))
  const result = await rerouteStep(
    { entityType: LEAVE_ENTITY.request, entityId: id, stepId: input.step_id, newApproverId: input.approver_id, actorId: input.actorId },
    deps.approvalRepo,
    transaction,
  )
  if (result.isCurrent) {
    await notifyLeave(LEAVE_EVENTS.rerouted, [input.approver_id], request, input.actorId, deps, transaction, {
      extra: { '#StepName': result.stepLabel },
    })
  }
  return { success: true, step_id: result.stepId, previous_approver_id: result.previousApproverId, approver_id: input.approver_id }
}

/** Requester or admin reminds the current approver */
export const nudgeLeaveRequestUseCase = async (id: number, actorId: number, deps: TLeaveDeps, transaction: Transaction) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  if (request.emp_id !== actorId && !(await deps.accessRepo.isHrAdmin(actorId, transaction))) {
    throw forbiddenError('Only the applicant or HR can remind the approver')
  }
  ensurePending(request, await deps.requestRepo.getLeaveStatuses(transaction))
  const result = await nudgeApprover({ entityType: LEAVE_ENTITY.request, entityId: id, actorId }, deps.approvalRepo, transaction)
  await notifyLeave(LEAVE_EVENTS.nudge, result.notifyIds, request, actorId, deps, transaction)
  return { success: true, notified: result.notifyIds.length }
}

/** Admin selects another relief officer or removes it (scope and disable flag of the policy apply) */
export const editReliefOfficerUseCase = async (
  id: number,
  input: PutApiV1HrmsLeaveRequestsIdReliefOfficerBody & { actorId: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  ensurePending(request, statuses)
  const detail = request.policy.leave_detail
  const approval = await deps.approvalRepo.getCurrent(LEAVE_ENTITY.request, id, transaction)
  const workflowRunning = approval?.status === 'pending'
  const reliefOfficerId = input.relief_officer_id ?? null

  if (reliefOfficerId) {
    await validateReliefOfficer(
      { employee: request.employee as TLeaveEmployee, detail, statuses },
      reliefOfficerId,
      { start_date: toIsoDate(request.from_date), end_date: toIsoDate(request.to_date) },
      deps,
      transaction,
    )
  }
  // PENDING CONFIRMATION: once the workflow runs, a relief officer set by the admin needs no acceptance
  const needsAcceptance = Boolean(reliefOfficerId) && !workflowRunning && detail.relief_officer_approval !== 'none'
  await deps.requestRepo.updateRequest(
    id,
    {
      relief_officer_id: reliefOfficerId,
      relief_officer_status: needsAcceptance ? 'pending' : reliefOfficerId && workflowRunning ? 'accepted' : 'not_required',
      updated_by: input.actorId,
    },
    transaction,
  )
  if (needsAcceptance) {
    const saved = (await deps.requestRepo.getRequest(id, transaction)) as TPolicyRequest
    await notifyLeave(LEAVE_EVENTS.reliefRequest, reliefApproverIds(saved), saved, input.actorId, deps, transaction, {
      modulePath: LEAVE_FRONT_URLS.reliefRequests,
    })
  } else if (!workflowRunning) {
    await startLeaveWorkflow(id, input.actorId, deps, transaction)
  }
  return { success: true, relief_officer_id: reliefOfficerId }
}

/** Relief officer (or their line manager) accepts or declines; on accept the approval workflow starts */
export const respondReliefRequestUseCase = async (
  id: number,
  input: PutApiV1HrmsLeaveReliefRequestsIdBody & { actorId: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  ensurePending(request, await deps.requestRepo.getLeaveStatuses(transaction))
  if (request.relief_officer_status !== 'pending') throw badRequestError('This relief officer request is not pending')
  if (!reliefApproverIds(request).includes(input.actorId)) throw forbiddenError('You cannot respond to this relief officer request')

  const accepted = input.action === 'accept'
  await deps.requestRepo.updateRequest(
    id,
    { relief_officer_status: accepted ? 'accepted' : 'declined', remarks: input.comment ?? request.remarks, updated_by: input.actorId },
    transaction,
  )
  await notifyLeave(accepted ? LEAVE_EVENTS.reliefAccepted : LEAVE_EVENTS.reliefDeclined, [request.emp_id], request, input.actorId, deps, transaction, {
    modulePath: LEAVE_FRONT_URLS.myRequests,
  })
  // PENDING CONFIRMATION: after a decline the applicant (or admin) selects another relief officer
  const workflow = accepted ? await startLeaveWorkflow(id, input.actorId, deps, transaction) : null
  return { success: true, relief_officer_status: accepted ? 'accepted' : 'declined', status: workflow?.status ?? 'pending' }
}

/** Employee cancels a pending request; pending days are released */
export const cancelLeaveRequestUseCase = async (
  id: number,
  input: { actorId: number; reason?: string | null },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  if (request.emp_id !== input.actorId) throw forbiddenError('You can only cancel your own leave requests')
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  ensurePending(request, statuses)

  const approval = await deps.approvalRepo.getCurrent(LEAVE_ENTITY.request, id, transaction)
  const currentStep = approval?.approval_request_steps?.find((s) => s.step_order === approval.current_step_order)
  await cancelApproval({ entityType: LEAVE_ENTITY.request, entityId: id, actorId: input.actorId }, deps.approvalRepo, transaction)
  await deps.requestRepo.updateRequest(
    id,
    {
      status_id: statuses.cancelled,
      status_by_supervisor: statuses.cancelled,
      status_by_manager: statuses.cancelled,
      cancelled_at: new Date(),
      remarks: input.reason?.trim() || request.remarks,
      updated_by: input.actorId,
    },
    transaction,
  )
  await deps.requestRepo.logStatusTransition(id, request.status?.name ?? 'Pending', 'Cancelled', input.actorId, transaction)
  await refreshRequestBalance(request, statuses, await loadLeaveSettings(deps.settingRepo, transaction), input.actorId, deps, transaction)
  const notify = [
    approval?.status === 'pending' ? currentStep?.approver_id : null,
    request.relief_officer_status === 'pending' ? request.relief_officer_id : null,
  ]
  await notifyLeave(LEAVE_EVENTS.cancelled, notify, request, input.actorId, deps, transaction)
  return { success: true }
}

/**
 * The requester may edit a pending request until an approver approved a step.
 * PENDING CONFIRMATION: editable while no approval step is approved (relief officer acceptance does not lock it)
 */
const editBlockReason = (request: LeaveRequest, approval: ApprovalRequest | null | undefined, statuses: TLeaveStatusIds) => {
  if (!request.policy_id) return 'Old CRM leave requests cannot be edited here'
  if (request.status_id !== statuses.pending) return 'Only pending leave requests can be edited'
  if (approval?.approval_request_steps?.some((s) => s.status === 'approved')) return 'This leave request is already being approved and cannot be edited'
  return null
}

/**
 * Employee edits their pending request: every rule of Apply for Leave is checked again, new files are added,
 * the balances of the old and new policy / year are refreshed and the relief officer request / workflow restarts.
 */
export const editMyLeaveRequestUseCase = async (
  id: number,
  input: { actorId: number; body: TApplyLeaveBody; files?: Express.Multer.File[] },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const { actorId, body } = input
  const files = input.files ?? []
  const request = await loadPolicyRequest(id, deps, transaction)
  if (request.emp_id !== actorId) throw forbiddenError('You can only edit your own leave requests')
  const approval = await deps.approvalRepo.getCurrent(LEAVE_ENTITY.request, id, transaction)
  const blockReason = editBlockReason(request, approval, await deps.requestRepo.getLeaveStatuses(transaction))
  if (blockReason) throw badRequestError(blockReason)

  const ctx = await buildLeaveContext(actorId, body.policy_id, deps, transaction)
  const { days, unit, period } = calculatePeriod(ctx, body)
  const samePolicyYear = request.policy_id === ctx.policy.id && yearOf(request.from_date) === yearOf(period.start_date)
  const existingFiles = (await deps.requestRepo.getAttachments(id, transaction)).length
  const { isBackdated } = await validateLeaveApplication(ctx, body, days, period, files, deps, transaction, {
    id,
    existingFiles,
    // the pending days of this request are already taken from the balance of its policy and year
    releasedDays: samePolicyYear ? leaveDaysOf(request, ctx.settings.hoursPerDay) : 0,
  })

  await cancelApproval({ entityType: LEAVE_ENTITY.request, entityId: id, actorId }, deps.approvalRepo, transaction)
  // PENDING CONFIRMATION: an edit asks the relief officer again and restarts the approval from the first step
  const reliefApprovalNeeded = Boolean(body.relief_officer_id) && ctx.detail.relief_officer_approval !== 'none'
  await deps.requestRepo.updateRequest(
    id,
    {
      req_type_id: ctx.detail.leave_type_id,
      policy_id: ctx.policy.id,
      from_date: period.start_date,
      to_date: period.end_date,
      leaving_date: period.start_date,
      joining_date: period.resumption_date,
      total_days: Math.ceil(days),
      duration: Number(body.duration),
      duration_unit: unit,
      end_half_day: period.end_half_day,
      include_holiday_weekend: Boolean(ctx.detail.weekends_count || ctx.detail.public_holidays_count),
      reason: body.reason?.trim() ?? '',
      relief_officer_id: body.relief_officer_id ?? null,
      relief_officer_status: reliefApprovalNeeded ? 'pending' : 'not_required',
      handover_note: body.handover_note?.trim() || null,
      is_backdated: isBackdated ? 1 : 0,
      updated_by: actorId,
    },
    transaction,
  )
  if (files.length) {
    await uploadFiles({ files, entityId: id, entityCode: request.code, entityType: 'leaveRequest', model: leaveRequestData.assignLeaveRequestAttachment })
  }

  // old policy / year releases the days, new policy / year holds them as pending
  if (!samePolicyYear) await refreshRequestBalance(request, ctx.statuses, ctx.settings, actorId, deps, transaction)
  const balance = await refreshPolicyBalance(
    { employee: ctx.employee, policy: ctx.policy, year: yearOf(period.start_date), statuses: ctx.statuses, hoursPerDay: ctx.settings.hoursPerDay, userId: actorId },
    deps,
    transaction,
  )

  const saved = (await deps.requestRepo.getRequest(id, transaction)) as TPolicyRequest
  if (reliefApprovalNeeded) {
    await notifyLeave(LEAVE_EVENTS.reliefRequest, reliefApproverIds(saved), saved, actorId, deps, transaction, {
      modulePath: LEAVE_FRONT_URLS.reliefRequests,
    })
    return { success: true, id, code: request.code, status: 'pending_relief_officer', resumption_date: period.resumption_date, balance }
  }
  const workflow = await startLeaveWorkflow(id, actorId, deps, transaction)
  return { success: true, id, code: request.code, status: workflow.status, current_step: workflow.currentStep, resumption_date: period.resumption_date, balance }
}

/* ---------------------------------------- Lists & details ---------------------------------------- */

const requestListInclude = (employeeWhere?: WhereOptions) => [
  {
    model: leaveRequestData.employee,
    as: 'employee',
    attributes: ['id', 'code', 'employee_name', 'profile_image', 'emp_department_id', 'emp_designation_id', 'emp_direct_supervisor_name_id'],
    ...(employeeWhere ? { where: employeeWhere } : {}),
    include: [
      { model: leaveRequestData.designation, as: 'empDesignation', attributes: ['id', 'name'] },
      { model: leaveRequestData.department, as: 'empDepartment', attributes: ['id', 'name'] },
    ],
  },
  {
    model: leaveRequestData.hrPolicy,
    as: 'policy',
    attributes: ['id', 'code', 'title'],
    include: [{ model: leaveRequestData.hrLeavePolicyDetail, as: 'leave_detail', attributes: ['id', 'has_allowance', 'relief_officer_approval', 'disable_relief_officer'] }],
  },
  { model: leaveRequestData.mLeaveRequestType, as: 'requestType', attributes: ['id', 'name'] },
  { model: leaveRequestData.mLeaveStatus, as: 'status', attributes: ['id', 'name'] },
  { model: leaveRequestData.employee, as: 'relief_officer', attributes: ['id', 'code', 'employee_name', 'emp_direct_supervisor_name_id'] },
]

/** Status text of a request: relief officer step, current approval step or the status name */
const statusTextOf = (request: LeaveRequest, approval: ApprovalRequest | undefined, statuses: TLeaveStatusIds) => {
  if (request.status_id === statuses.pending && request.relief_officer_status === 'pending') {
    const name = request.relief_officer?.employee_name
    return { status_text: 'Pending Relief Officer', status_detail: `PENDING RELIEF OFFICER${name ? ` (${name})` : ''}`, current_step_label: 'Relief Officer', current_approver: request.relief_officer ? { id: request.relief_officer.id, employee_name: request.relief_officer.employee_name } : null }
  }
  const described = describeApprovalStatus(request.status_id === statuses.pending ? approval : null)
  return {
    ...described,
    status_text: described.status_text ?? request.status?.name ?? null,
    status_detail: described.status_detail ?? request.status?.name?.toUpperCase() ?? null,
  }
}

const withStatusTexts = async (rows: LeaveRequest[], deps: Pick<TLeaveDeps, 'approvalRepo' | 'requestRepo'>, transaction: Transaction) => {
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const approvals = await deps.approvalRepo.getCurrentForEntities(
    LEAVE_ENTITY.request,
    rows.filter((r) => r.policy_id).map((r) => r.id),
    transaction,
  )
  const byEntity = new Map(approvals.map((a) => [a.entity_id, a]))
  return rows.map((row) => ({
    ...row.toJSON(),
    leave_type: row.policy?.title ?? row.requestType?.name ?? null,
    leave_days: leaveDaysOf(row),
    is_legacy: !row.policy_id,
    can_edit: !editBlockReason(row, byEntity.get(row.id), statuses),
    ...statusTextOf(row, byEntity.get(row.id), statuses),
  }))
}

/** GET /hrms/leave/requests (admin) and /hrms/leave/my/requests (subset of the same params) */
export type TLeaveRequestListQuery = TPaged<GetApiV1HrmsLeaveRequestsParams>

const listLeaveRequests = async (query: TLeaveRequestListQuery, deps: TLeaveDeps, transaction: Transaction, extraWhere: WhereOptions[] = []) => {
  const parsedSearch: SearchParams = query.searchQuery ? JSON.parse(query.searchQuery) : {}
  const multipleSort: TSort = query.sortDirection ? JSON.parse(query.sortDirection) : [['from_date', 'DESC']]
  const conditions: WhereOptions[] = [...extraWhere]
  if (query.employee_id) conditions.push({ emp_id: query.employee_id })
  if (query.policy_id) conditions.push({ policy_id: query.policy_id })
  if (query.status_id) conditions.push({ status_id: query.status_id })
  if (query.department_id) conditions.push({ '$employee.emp_department_id$': query.department_id })
  if (query.start_date) conditions.push({ from_date: { [Op.gte]: query.start_date } })
  if (query.end_date) conditions.push({ from_date: { [Op.lte]: query.end_date } })
  if (query.has_allowance) conditions.push({ '$policy.leave_detail.has_allowance$': 1 })
  if (query.search) {
    conditions.push({
      [Op.or]: [
        { '$employee.employee_name$': { [Op.like]: `%${query.search}%` } },
        { '$employee.code$': { [Op.like]: `%${query.search}%` } },
        { '$policy.title$': { [Op.like]: `%${query.search}%` } },
        { '$requestType.name$': { [Op.like]: `%${query.search}%` } },
        { code: { [Op.like]: `%${query.search}%` } },
      ],
    })
  }
  const attributes = Object.keys(leaveRequestData.leaveRequest.getAttributes())
  const result = await searchSortAndPaginate(
    parsedSearch,
    query.page,
    query.pageSize,
    multipleSort,
    attributes,
    { list: deps.requestRepo.listPolicyRequests },
    transaction,
    requestListInclude() as TModuleIncludedWithNested<TModelsArray>,
    '',
    '',
    '',
    { [Op.and]: conditions } as unknown as TWhereClause,
  )
  return { count: result.count, rows: await withStatusTexts(result.rows, deps, transaction) }
}

/** Admin list: old CRM requests are included */
export const leaveRequestAdminListUseCase = (query: TLeaveRequestListQuery, deps: TLeaveDeps, transaction: Transaction) =>
  listLeaveRequests(query, deps, transaction)

/**
 * Self Service dashboard "Team availability": approved leave of the logged-in employee's department.
 * Only names, dates and the leave type are returned (no reason, attachments or balances).
 */
export const myTeamLeaveUseCase = async (
  actorId: number,
  query: { start_date?: string; end_date?: string },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const employee = await loadLeaveEmployee(actorId, deps, transaction)
  if (!employee.emp_department_id) return { rows: [] }
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const start = query.start_date ?? dayjs().subtract(120, 'day').format('YYYY-MM-DD')
  const end = query.end_date ?? dayjs().add(30, 'day').format('YYYY-MM-DD')
  const { rows } = await listLeaveRequests(
    { page: 1, pageSize: 200, department_id: employee.emp_department_id, status_id: statuses.approved, end_date: end },
    deps,
    transaction,
    [{ to_date: { [Op.gte]: start } }, { emp_id: { [Op.ne]: actorId } }],
  )
  return {
    rows: rows.map((row) => ({
      id: row.id,
      employee: row.employee ? { id: row.employee.id, employee_name: row.employee.employee_name, profile_image: row.employee.profile_image ?? null } : null,
      leave_type: row.leave_type,
      from_date: row.from_date,
      to_date: row.to_date,
      joining_date: row.joining_date,
    })),
  }
}

/** Leave history of the logged-in employee */
export const myLeaveRequestListUseCase = (employeeId: number, query: TLeaveRequestListQuery, deps: TLeaveDeps, transaction: Transaction) =>
  listLeaveRequests({ ...query, employee_id: employeeId }, deps, transaction)

/**
 * A leave request is visible to HR, the applicant, the applicant's line manager, the relief officer
 * (and the relief officer's line manager) and everybody in its approval cycle: approvers, candidates,
 * the employees they re-routed from and the delegates of the approvers.
 */
const ensureCanViewRequest = async (request: LeaveRequest, actorId: number, deps: TLeaveDeps, transaction: Transaction) => {
  if (!actorId) throw forbiddenError('You cannot view this leave request')
  if ([request.emp_id, request.relief_officer_id, request.employee?.emp_direct_supervisor_name_id, request.relief_officer?.emp_direct_supervisor_name_id].includes(actorId)) {
    return
  }
  if (request.policy_id) {
    const approval = await deps.approvalRepo.getCurrent(LEAVE_ENTITY.request, request.id, transaction)
    const steps = approval?.approval_request_steps ?? []
    if (steps.some((s) => [s.approver_id, s.acted_by, s.rerouted_from_id].includes(actorId))) return
    const candidates = await deps.approvalRepo.getStepCandidates(steps.map((s) => s.id), transaction)
    if (candidates.some((c) => c.employee_id === actorId)) return
    const delegators = await deps.approvalRepo.findDelegatorsOf(actorId, null, todayIso(), transaction)
    if (steps.some((s) => s.approver_id && delegators.includes(s.approver_id))) return
  }
  if (await deps.accessRepo.isHrAdmin(actorId, transaction)) return
  throw forbiddenError('You cannot view this leave request')
}

/** Leave of another employee: HR, the employee or the employee's line manager */
export const ensureCanSeeEmployeeLeave = async (employeeId: number, actorId: number, deps: TLeaveDeps, transaction: Transaction) => {
  if (actorId && actorId === employeeId) return
  const employee = await deps.requestRepo.getEmployeeForLeave(employeeId, transaction)
  if (employee && actorId && employee.emp_direct_supervisor_name_id === actorId) return
  if (await deps.accessRepo.isHrAdmin(actorId, transaction)) return
  throw forbiddenError("You cannot view this employee's leave")
}

/** View Request: details with the current approval text, attachments and the balance of the policy */
export const leaveRequestDetailsUseCase = async (id: number, actorId: number, deps: TLeaveDeps, transaction: Transaction) => {
  const request = await deps.requestRepo.getRequest(id, transaction)
  if (!request) throw notFoundError('Leave request', id)
  await ensureCanViewRequest(request, actorId, deps, transaction)
  const [row] = await withStatusTexts([request], deps, transaction)
  const attachments = await deps.requestRepo.getAttachments(id, transaction)
  let balance: TPolicyBalanceSnapshot | null = null
  if (request.policy?.leave_detail) {
    balance = await currentBalance(
      {
        employee: request.employee as TLeaveEmployee,
        policy: request.policy,
        detail: request.policy.leave_detail,
        today: todayIso(),
      } as TLeaveContext,
      yearOf(request.from_date),
      deps,
      transaction,
    )
  }
  const days = leaveDaysOf(request)
  return {
    ...row,
    duration_text: `${Number(request.duration ?? days).toFixed(2)} (${days} ${request.duration_unit === 'hours' ? 'Hour' : 'Day'}${days === 1 ? '' : 's'})`,
    resumption_date: request.joining_date ? toIsoDate(request.joining_date) : null,
    applied_on: request.created_at,
    attachments,
    balance,
  }
}

/** Approval Details: steps of the current approval cycle (old CRM requests return their approver columns) */
export const leaveRequestApprovalsUseCase = async (id: number, actorId: number, deps: TLeaveDeps, transaction: Transaction) => {
  const request = await deps.requestRepo.getRequest(id, transaction)
  if (!request) throw notFoundError('Leave request', id)
  await ensureCanViewRequest(request, actorId, deps, transaction)
  if (!request.policy_id) {
    return { legacy: true, request: await getSingleRequestUseCase(id, deps.requestRepo, transaction) }
  }
  return { legacy: false, approval: await getApprovalDetails({ entityType: LEAVE_ENTITY.request, entityId: id }, deps.approvalRepo, transaction) }
}

/** Leave requests and plans waiting for the logged-in approver (or delegate) */
export const myLeaveApprovalsUseCase = async (
  actorId: number,
  query: TPaged<GetApiV1HrmsLeaveMyApprovalsParams>,
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const entityTypes = query.entity_type ? [query.entity_type] : [LEAVE_ENTITY.request, LEAVE_ENTITY.plan]
  const { rows, count } = await listMyPendingApprovals({ actorId, entityTypes, page: query.page, pageSize: query.pageSize }, deps.approvalRepo, transaction)
  const ids = (type: string) => rows.filter((s) => s.approval_request?.entity_type === type).map((s) => s.approval_request.entity_id)
  const requests = new Map(
    (await deps.requestRepo.listPolicyRequests({ where: { id: { [Op.in]: ids(LEAVE_ENTITY.request) } }, include: requestListInclude(), transaction })).rows.map((r) => [r.id, r]),
  )
  const plans = new Map((await deps.planRepo.getPlansByIds(ids(LEAVE_ENTITY.plan), transaction)).map((p) => [p.id, p]))
  return {
    count,
    rows: rows.map((step) => {
      const entityType = step.approval_request.entity_type
      const entityId = step.approval_request.entity_id
      return {
        step_id: step.id,
        step_label: step.step_label,
        approver_id: step.approver_id,
        submitted_at: step.approval_request.submitted_at,
        entity_type: entityType,
        entity_id: entityId,
        requester: step.approval_request.requester,
        record: (entityType === LEAVE_ENTITY.request ? requests.get(entityId) : plans.get(entityId)) ?? null,
      }
    }),
  }
}

/** Requests where the logged-in employee is the relief officer (or the relief officer's line manager) */
export const myReliefRequestsUseCase = async (
  actorId: number,
  query: TPaged<GetApiV1HrmsLeaveReliefRequestsParams>,
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const where: WhereOptions = {
    policy_id: { [Op.ne]: null },
    ...(query.relief_officer_status ? { relief_officer_status: query.relief_officer_status } : { relief_officer_status: { [Op.ne]: 'not_required' } }),
    [Op.or]: [
      { relief_officer_id: actorId },
      { '$relief_officer.emp_direct_supervisor_name_id$': actorId, '$policy.leave_detail.relief_officer_approval$': 'line_manager' },
    ],
  }
  const result = await deps.requestRepo.listPolicyRequests({
    where,
    include: requestListInclude(),
    order: [['from_date', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
    subQuery: false,
    transaction,
  })
  const rows = await withStatusTexts(result.rows, deps, transaction)
  return {
    count: result.count,
    rows: rows.map((row, index) => ({
      ...row,
      can_respond: row.relief_officer_status === 'pending' && reliefApproverIds(result.rows[index] as TPolicyRequest).includes(actorId),
    })),
  }
}

/* -------------------------------------------- Resumption -------------------------------------------- */

/** PENDING CONFIRMATION: employee confirms the date they resumed after an approved leave */
export const submitLeaveResumptionUseCase = async (
  id: number,
  input: PutApiV1HrmsLeaveMyRequestsIdResumptionBody & { actorId: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  if (request.emp_id !== input.actorId) throw forbiddenError('You can only submit the resumption of your own leave')
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  if (request.status_id !== statuses.approved) throw badRequestError('Only approved leave can be resumed')
  const settings = await loadLeaveSettings(deps.settingRepo, transaction)
  if (!settings.resumptionEnabled) throw badRequestError('Leave resumption is not enabled')
  if (!['not_due', 'declined'].includes(request.resumption_status)) throw badRequestError('The resumption is already submitted')
  if (input.actual_resumption_date < toIsoDate(request.from_date)) throw badRequestError('Resumption date cannot be before the leave start date')
  if (input.actual_resumption_date > todayIso()) throw badRequestError('Resumption date cannot be in the future')

  const confirmed = !settings.resumptionConfirmationRequired
  await deps.requestRepo.updateRequest(
    id,
    {
      resumption_status: confirmed ? 'confirmed' : 'pending',
      actual_resumption_date: input.actual_resumption_date,
      remarks: input.remarks ?? request.remarks,
      ...(confirmed ? { resumption_confirmed_by: input.actorId, resumption_confirmed_at: new Date() } : {}),
      updated_by: input.actorId,
    },
    transaction,
  )
  if (!confirmed) {
    await notifyLeave(LEAVE_EVENTS.resumptionSubmitted, [request.employee.emp_direct_supervisor_name_id], request, input.actorId, deps, transaction, {
      modulePath: LEAVE_FRONT_URLS.resumption,
    })
  }
  return { success: true, resumption_status: confirmed ? 'confirmed' : 'pending' }
}

export const leaveResumptionListUseCase = async (
  query: TPaged<GetApiV1HrmsLeaveResumptionRequestsParams>,
  actorId: number,
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  // HR sees every resumption; a line manager sees the resumptions of their direct reports
  const reportIds = (await deps.accessRepo.isHrAdmin(actorId, transaction)) ? null : await deps.accessRepo.listDirectReportIds(actorId, transaction)
  if (reportIds && !reportIds.length) return { count: 0, rows: [] }
  const employeeFilter = query.employee_id
    ? reportIds && !reportIds.includes(query.employee_id)
      ? { emp_id: -1 }
      : { emp_id: query.employee_id }
    : reportIds
      ? { emp_id: { [Op.in]: reportIds } }
      : {}
  const where: WhereOptions = {
    policy_id: { [Op.ne]: null },
    status_id: statuses.approved,
    ...employeeFilter,
    ...(query.resumption_status
      ? { resumption_status: query.resumption_status }
      : { [Op.or]: [{ resumption_status: 'pending' }, { resumption_status: 'not_due', joining_date: { [Op.lte]: todayIso() } }] }),
  }
  const result = await deps.requestRepo.listPolicyRequests({
    where,
    include: requestListInclude(),
    order: [['joining_date', 'DESC']],
    offset: (query.page - 1) * query.pageSize,
    limit: query.pageSize,
    distinct: true,
    transaction,
  })
  return { count: result.count, rows: await withStatusTexts(result.rows, deps, transaction) }
}

/** PENDING CONFIRMATION: admin or line manager confirms / declines the submitted resumption */
export const decideLeaveResumptionUseCase = async (
  id: number,
  input: PutApiV1HrmsLeaveResumptionRequestsIdBody & { actorId: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const request = await loadPolicyRequest(id, deps, transaction)
  if (request.resumption_status !== 'pending') throw badRequestError('There is no pending resumption for this leave')
  if (request.emp_id === input.actorId) throw forbiddenError('You cannot confirm your own resumption')
  if (request.employee?.emp_direct_supervisor_name_id !== input.actorId && !(await deps.accessRepo.isHrAdmin(input.actorId, transaction))) {
    throw forbiddenError("Only HR or the employee's line manager can confirm the resumption")
  }
  await deps.requestRepo.updateRequest(
    id,
    {
      resumption_status: input.action === 'confirm' ? 'confirmed' : 'declined',
      ...(input.actual_resumption_date ? { actual_resumption_date: input.actual_resumption_date } : {}),
      remarks: input.remarks ?? request.remarks,
      resumption_confirmed_by: input.actorId,
      resumption_confirmed_at: new Date(),
      updated_by: input.actorId,
    },
    transaction,
  )
  return { success: true, resumption_status: input.action === 'confirm' ? 'confirmed' : 'declined' }
}

/* -------------------------------------------- Dashboard -------------------------------------------- */

/** Leave Manager dashboard: applications by policy, by status and by month of the year */
export const leaveDashboardUseCase = async (year: number, deps: Pick<TLeaveDeps, 'requestRepo'>, transaction: Transaction) => {
  const byPolicy = await deps.requestRepo.countForDashboard('policy', year, transaction)
  const byStatus = await deps.requestRepo.countForDashboard('status', year, transaction)
  const byMonth = new Map((await deps.requestRepo.countForDashboard('month', year, transaction)).map((r) => [Number(r.key), r.total]))
  return {
    year,
    total: byStatus.reduce((total, r) => total + r.total, 0),
    by_policy: byPolicy.map((r) => ({ leave_type_id: r.key, name: r.name, total: r.total })),
    by_status: byStatus.map((r) => ({ status_id: r.key, name: r.name, total: r.total })),
    by_month: Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      name: dayjs(`${year}-${String(i + 1).padStart(2, '0')}-01`).format('MMMM'),
      total: byMonth.get(i + 1) ?? 0,
    })),
  }
}

/* ------------------------------------------ History upload ------------------------------------------ */

type THistoryColumnKey = 'code' | 'policy' | 'start_date' | 'end_date' | 'duration' | 'reason'

const HISTORY_DATE_FORMATS = ['DD/MM/YYYY', 'D/M/YYYY', 'DD-MM-YYYY', 'D-M-YYYY', 'YYYY-MM-DD']

export const LEAVE_HISTORY_TEMPLATE_FILE_NAME = 'upload-leave-history-template.csv'

export const LEAVE_HISTORY_BULK_COLUMNS: TBulkUploadColumn<THistoryColumnKey>[] = [
  { key: 'code', header: 'Employee_Code (Staff ID)', aliases: ['Employee Code', 'Staff ID'], required: true },
  { key: 'policy', header: 'Leave Policy', aliases: ['Leave Type'], required: true },
  { key: 'start_date', header: 'Start Date (DD/MM/YYYY)', aliases: ['Start Date'], required: true },
  { key: 'end_date', header: 'End Date (DD/MM/YYYY)', aliases: ['End Date'], required: true },
  { key: 'duration', header: 'Duration (Days)', aliases: ['Duration', 'Days'] },
  { key: 'reason', header: 'Reason' },
]

const historyHeader = (key: THistoryColumnKey) => LEAVE_HISTORY_BULK_COLUMNS.find((c) => c.key === key)!.header

export const leaveHistoryBulkTemplateUseCase = () => ({
  fileName: LEAVE_HISTORY_TEMPLATE_FILE_NAME,
  content: buildBulkUploadTemplateCsv(LEAVE_HISTORY_BULK_COLUMNS),
})

/**
 * Upload Leave History of a company: every valid row becomes an approved leave request (source = bulk_upload)
 * and the balances of the affected employees are recalculated. The upload is logged in hr_bulk_upload_logs.
 */
export const leaveHistoryBulkUploadUseCase = async (
  file: TBulkUploadFile | undefined,
  options: { dryRun: boolean; organizationId: number; userId: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  if (!options.organizationId) throw badRequestError('Select a company')
  if (!(await deps.requestRepo.organizationExists(options.organizationId, transaction))) throw badRequestError('Company not found')
  const moduleId = await deps.approvalRepo.findModuleIdByCode(LEAVE_MODULE_CODES.request, transaction)
  if (!moduleId) throw badRequestError(`Module ${LEAVE_MODULE_CODES.request} is not configured`)
  const rows = await parseBulkUploadFile(file, LEAVE_HISTORY_BULK_COLUMNS)

  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const calendar: TLeaveCalendar = { ...(await deps.requestRepo.getLeaveCalendar(transaction)), locationId: null }
  const codes = [...new Set(rows.map((r) => bulkCell.text(r.values.code, historyHeader('code'))).filter((c): c is string => Boolean(c)))]
  const employees = new Map((await deps.requestRepo.findEmployeesByCodes(codes, transaction)).map((e) => [e.code.toLowerCase(), e]))
  const policies = await deps.policyRepo.listWithSettings(null, transaction, true)
  const policyByTitle = new Map(policies.map((p) => [p.title.toLowerCase(), p]))
  const accepted: { employeeId: number; from: string; to: string }[] = []

  const mapRow = async (row: TBulkUploadRow<THistoryColumnKey>) => {
    const { values } = row
    const code = bulkCell.text(values.code, historyHeader('code'), true)!
    const employee = employees.get(code.toLowerCase())
    if (!employee) throw new BulkUploadRowError('Employee not found for this employee code', historyHeader('code'), code)
    // PENDING CONFIRMATION: company of an employee = employees.emp_doc_sponsor_id
    if (employee.emp_doc_sponsor_id && employee.emp_doc_sponsor_id !== options.organizationId) {
      throw new BulkUploadRowError('Employee does not belong to the selected company', historyHeader('code'), code)
    }
    const policyName = bulkCell.text(values.policy, historyHeader('policy'), true)!
    const policy = policyByTitle.get(policyName.toLowerCase())
    if (!policy) throw new BulkUploadRowError('Leave policy not found', historyHeader('policy'), policyName)
    const from = bulkCell.date(values.start_date, historyHeader('start_date'), HISTORY_DATE_FORMATS, true)!
    const to = bulkCell.date(values.end_date, historyHeader('end_date'), HISTORY_DATE_FORMATS, true)!
    if (to < from) throw new BulkUploadRowError('End date must be on or after the start date', historyHeader('end_date'), values.end_date)
    const duration =
      bulkCell.number(values.duration, historyHeader('duration')) ?? countChargeableDays(from, to, calendar, leaveRules(policy.leave_detail))
    if (!(duration > 0)) throw new BulkUploadRowError('Duration must be greater than 0', historyHeader('duration'), values.duration)

    const clash = accepted.find((a) => a.employeeId === employee.id && dateRangesOverlap(a.from, a.to, from, to))
    if (clash) throw new BulkUploadRowError(`Overlaps another row of the file (${clash.from} - ${clash.to})`, historyHeader('start_date'), values.start_date)
    const overlapping = await deps.requestRepo.findOverlapping(employee.id, from, to, [statuses.pending, statuses.approved], transaction)
    if (overlapping.length) throw new BulkUploadRowError('Employee already has a leave request in this period', historyHeader('start_date'), values.start_date)
    accepted.push({ employeeId: employee.id, from, to })
    return { employee, policy, from, to, duration, reason: bulkCell.text(values.reason, historyHeader('reason')) }
  }

  const log = await deps.requestRepo.createBulkUploadLog(
    { module_id: moduleId, upload_type: 'leave_history', organization_id: options.organizationId, file_name: file?.originalname ?? 'leave-history.csv', total_rows: rows.length, status: 'uploaded', created_by: options.userId },
    transaction,
  )
  const touched = new Map<string, { employee: TLeaveEmployee; policy: HrPolicy; from: string }>()
  const result = await processBulkUpload({
    rows,
    mapRow,
    dryRun: options.dryRun,
    persistRow: async ({ data }) => {
      await deps.requestRepo.createPolicyRequest(
        {
          emp_id: data.employee.id,
          req_type_id: data.policy.leave_detail.leave_type_id,
          policy_id: data.policy.id,
          status_id: statuses.approved,
          status_by_supervisor: statuses.approved,
          status_by_manager: statuses.approved,
          from_date: data.from,
          to_date: data.to,
          leaving_date: data.from,
          joining_date: nextWorkingDay(data.to, calendar),
          total_days: Math.ceil(data.duration),
          duration: data.duration,
          duration_unit: 'days',
          reason: data.reason ?? 'Uploaded leave history',
          code: await deps.requestRepo.nextCode(transaction),
          start_half_day: false,
          end_half_day: false,
          air_ticket: false,
          include_holiday_weekend: false,
          is_backdated: data.from < todayIso() ? 1 : 0,
          source: 'bulk_upload',
          bulk_upload_id: log.id,
          approved_by_manager: options.userId,
          created_by: options.userId,
        },
        transaction,
      )
      touched.set(`${data.employee.id}-${data.policy.id}-${yearOf(data.from)}`, { employee: data.employee, policy: data.policy, from: data.from })
    },
  })
  const settings = await loadLeaveSettings(deps.settingRepo, transaction)
  for (const item of touched.values()) {
    await refreshRequestBalance({ employee: item.employee, policy: item.policy, from_date: item.from }, statuses, settings, options.userId, deps, transaction)
  }
  await deps.requestRepo.updateBulkUploadLog(
    log.id,
    { success_rows: result.success_count, failed_rows: result.failed_count, status: options.dryRun ? 'validated' : 'processed' },
    transaction,
  )
  return { ...result, upload_id: log.id }
}

/* ------------------------------------------ Scheduled job ------------------------------------------ */

/**
 * Hourly leave job: commencement / resumption notifications configured on the policies (sent in the hour of
 * send_time, 07:00 when empty) and approval reminders of workflows with reminders enabled.
 */
export const leaveScheduledNotificationsUseCase = async (deps: TLeaveDeps, transaction: Transaction, now = new Date()) => {
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const hour = dayjs(now).format('HH')
  let sent = 0
  for (const [eventKey, column] of [
    [LEAVE_EVENTS.commencement, 'from_date'],
    [LEAVE_EVENTS.resumption, 'joining_date'],
  ] as const) {
    const settings = await deps.notificationRepo.findSettings(eventKey, null, transaction)
    for (const setting of settings) {
      if ((setting.send_time ?? '07:00').slice(0, 2) !== hour) continue
      const offset = setting.offset_direction === 'on' ? 0 : (setting.days_offset ?? 0) * (setting.offset_direction === 'after' ? -1 : 1)
      const date = dayjs(now).add(offset, 'day').format('YYYY-MM-DD')
      const requests = (await deps.requestRepo.findApprovedByDate(column, date, statuses.approved, transaction)).filter((r) => r.policy_id === setting.policy_id)
      for (const request of requests) {
        const roleTargets = setting.recipients.filter((r) => ['department', 'designation', 'job_role'].includes(r.target_type) && r.target_id)
        const recipients = [
          ...setting.recipients.map((r) => {
            if (r.target_type === 'self') return request.emp_id
            if (r.target_type === 'line_manager') return request.employee?.emp_direct_supervisor_name_id
            if (r.target_type === 'employee') return r.target_id
            return null
          }),
          ...(setting.recipients.some((r) => r.target_type === 'hod') && request.employee?.emp_department_id
            ? [await deps.approvalRepo.findDepartmentHod(request.employee.emp_department_id, transaction)]
            : []),
          ...(await deps.notificationRepo.findEmployeesByTargets(
            roleTargets.map((r) => ({ target_type: r.target_type as 'department' | 'designation' | 'job_role', target_id: Number(r.target_id) })),
            transaction,
          )),
        ]
        const result = await notifyLeave(eventKey, recipients, request, request.emp_id, deps, transaction)
        if (result.sent) sent++
      }
    }
  }
  const reminders = await collectDueReminders([LEAVE_ENTITY.request], deps.approvalRepo, transaction, now)
  for (const step of reminders) {
    const request = await deps.requestRepo.getRequest(step.approval_request.entity_id, transaction)
    if (request) await notifyLeave(LEAVE_EVENTS.reminder, [step.approver_id], request, request.emp_id, deps, transaction)
  }
  return { success: true, notifications: sent, reminders: reminders.length }
}

/**
 * Daily leave balance job (accrual, proration and rollover): saves the balance row of every active employee for
 * every leave policy they are eligible for, for the current year. A new year starts with the entitlement and the
 * rollover of last year's available days (expiry date of the pay grade setting); accrued days move up as the
 * policy's accrual frequency passes. Safe to run again: a row that is already right is saved with the same figures.
 */
export const leaveAccrualRolloverUseCase = async (deps: TLeaveDeps, transaction: Transaction, now = new Date()) => {
  const today = dayjs(now).format('YYYY-MM-DD')
  const year = dayjs(now).year()
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const settings = await loadLeaveSettings(deps.settingRepo, transaction)
  const policies = await deps.policyRepo.listWithSettings(null, transaction)
  let employees = 0
  let rows = 0
  const pageSize = 200
  for (let page = 0; ; page++) {
    const { rows: batch } = await deps.balanceRepo.listEmployees({
      where: { is_active: 1 },
      attributes: ['id'],
      order: [['id', 'ASC']],
      limit: pageSize,
      offset: page * pageSize,
      transaction,
    })
    if (!batch.length) break
    const people = await deps.requestRepo.getEmployeesForLeave(batch.map((e) => e.id), transaction)
    for (const employee of people) {
      employees++
      for (const policy of eligibleLeavePolicies(policies, employee, today)) {
        await refreshPolicyBalance({ employee, policy, year, statuses, hoursPerDay: settings.hoursPerDay, today }, deps, transaction)
        rows++
      }
    }
    if (batch.length < pageSize) break
  }
  return { success: true, year, employees, balances: rows }
}

/** Apply for leave: policies the logged-in employee is eligible for, with the settings the form needs */
export const myEligibleLeavePoliciesUseCase = async (employeeId: number, deps: TLeaveDeps, transaction: Transaction) => {
  const employee = await loadLeaveEmployee(employeeId, deps, transaction)
  const today = todayIso()
  const policies = await deps.policyRepo.listWithSettings(null, transaction)
  return policies
    .filter((policy) => !eligibilityReasons({ policy, detail: policy.leave_detail, employee, today }).length)
    .map((policy) => {
      const detail = policy.leave_detail
      const paygrade = paygradeSettingOf({ policy, employee })
      return {
        id: policy.id,
        code: policy.code,
        title: policy.title,
        description: policy.description,
        is_accrued: policy.is_accrued,
        is_splittable: policy.is_splittable,
        require_proof: policy.require_proof,
        require_reason: detail.require_reason,
        allow_apply_in_hours: detail.allow_apply_in_hours,
        allow_backdate: detail.allow_backdate,
        disable_relief_officer: detail.disable_relief_officer,
        relief_officer_scope: detail.relief_officer_scope,
        relief_officer_approval: detail.relief_officer_approval,
        weekends_count: detail.weekends_count,
        public_holidays_count: detail.public_holidays_count,
        notice_period_days: paygrade?.notice_period_days ?? 0,
        handover_note_required: paygrade?.handover_note_required ?? 0,
      }
    })
}

/**
 * Before the employee submits: which routing rule (if any) applies to this application. The apply screen shows a
 * confirmation popup when a rule matched; without a rule the policy workflow (or People & Culture) is used silently.
 */
export const leaveRoutingPreviewUseCase = async (
  employeeId: number,
  body: { policy_id: number; duration: number },
  deps: TLeaveDeps,
  transaction: Transaction,
) => {
  const ctx = await buildLeaveContext(employeeId, body.policy_id, deps, transaction)
  const employee = (await deps.approvalRepo.getEmployee(employeeId, transaction))!
  const route = await resolveApprovalWorkflow(
    LEAVE_MODULE_CODES.request,
    { employee, policyId: body.policy_id, days: Number(body.duration) },
    ctx.policy.approval_workflow_id,
    transaction,
  )
  const workflow = route.workflowId ? await deps.approvalRepo.getWorkflowWithSteps(route.workflowId, transaction) : null
  const steps = [...(workflow?.approval_workflow_steps ?? [])].sort((a, b) => a.step_order - b.step_order).map((st) => stepLabel(st))
  return {
    rule_matched: route.source === 'rule',
    rule_name: route.ruleName,
    source: route.source,
    workflow_name: workflow?.name ?? null,
    steps,
  }
}
