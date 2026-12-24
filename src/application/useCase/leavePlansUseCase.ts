import {
  PostApiV1LeavePlansBody,
  PostApiV1LeavePlansBodyApproverItem,
  PostApiV1NotificationsBody,
  PutApiV1LeavePlansIdBody,
  StatusCount,
} from '@/domain/types/models/api.schemas'
import { Op, Transaction, WhereOptions } from 'sequelize'
import {
  TSort,
  SearchParams,
  TModelsArray,
  TModuleIncludedWithNested,
} from '@/domain/types/globalTypes'
import { searchSortAndPaginate } from '../utils/common/searchSortAndPaginate'
import { mySqlLeavePlanRepoPort } from '../port/mysql/mySqlLeavePlanRepoPort'
import type { LeavePlan } from '@/infrastructure/orm/sqlize/models/LeavePlan'
import { mySqlLeavePlansDataRepository as leavePlansData } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlLeavePlansDataRepository'
import { uploadFiles } from '../utils/common/uploadsFiles'
import { MySqlEmployeeRepoPort } from '../port/mysql/mySqlEmployeeReferenceRepoPort'
import { mySqlNotificationTemplatesRepoPort } from '../port/mysql/mySqlNotificationTemplatesRepoPort'
import { FRONT_ENDPOINT, leavePlansCreate } from '../utils/common/moduleConst'
import { notificationCreateUseCase } from './notificationsUseCase'
import { MySqlNotificationsRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlNotificationsRepository'
import { MySqlRulesRepository } from '@/infrastructure/orm/repositories/mySqlSequelizeRepository/mySqlRulesRepository'
import { generateWhereClause } from 'test/utils/common'
import dayjs from 'dayjs'
import {
  GetApiV1HrmsLeavePlansHistoryParams,
  PostApiV1HrmsLeaveMyPlansBody,
  PostApiV1HrmsLeaveMyPlansSubmitBody,
} from '@/domain/types/models/api.schemas'
import { TLeaveDeps } from './leaveRequestUseCase'
import { buildBalanceSnapshot, eligibleLeavePolicies } from './leaveBalanceUseCase'
import { approveStep, declineStep, describeApprovalStatus, startApproval, TApprovalOutcome } from './hrms/approvalEngine'
import { sendHrNotification } from './hrms/hrNotificationUseCase'
import { loadLeaveSettings } from './hrms/leaveSettingUseCase'
import {
  badRequestError,
  forbiddenError,
  LEAVE_ENTITY,
  LEAVE_EVENTS,
  LEAVE_FRONT_URLS,
  LEAVE_MODULE_CODES,
  notFoundError,
  TPaged,
} from './hrms/leaveCommon'
import { countChargeableDays, toIsoDate } from '../utils/common/leaveCalculationUtils'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { TWhereClause } from '@/domain/types/globalTypes'

export const planCreateUseCase = async (
  input: PostApiV1LeavePlansBody,
  leaveRepo: Pick<
    mySqlLeavePlanRepoPort<Transaction>,
    'create' | 'createQueryApprover'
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
  // ======================
  // Resolve employee first
  // ======================
  const employee = await leavePlansData.employee.findByPk(input.emp_id!)
  if (!employee) throw new Error('Employee not found')

  const supervisorId = employee.emp_direct_supervisor_name_id
  const isDirectToHR = [31, 3].includes(Number(supervisorId))

  // ======================================
  // ✅ BACKEND STATUS FIX (based on routing)
  // ======================================
  if (isDirectToHR) {
    input.status_by_supervisor = 3 // override frontend value
    input.status_by_hr = 1
  }

  // ======================
  // Generate code
  // ======================
  const code = await getNextCode()
  input.code = code

  // ======================
  // Create Leave Plan
  // ======================
  const leavePlanID = await leaveRepo.create(input, transaction)

  if (!leavePlanID) {
    return { message: `There is no such Request` }
  }

  // ======================
  // Upload files
  // ======================
  const { files } = (image as { files?: Express.Multer.File[] }) || {}

  if (files?.length) {
    await uploadFiles({
      files,
      entityId: leavePlanID,
      entityCode: code,
      entityType: 'leavePlan',
      model: leavePlansData.assignLeavePlanAttachment,
    })
  }

  // ======================
  // Template + name
  // ======================
  const template = await notificationRepo.getTemplate(
    15,
    'create',
    transaction,
    null,
  )

  const employeeName = await employeeRepo.getEmployeeName(
    input.emp_id!,
    transaction,
  )

  const newMessage = template?.template.replace(
    '#UserName',
    employeeName?.employee_name || '',
  )

  // ===============================
  // ROUTING — HR DIRECT
  // ===============================
  if (isDirectToHR) {
    const hrEmployees = await leavePlansData.employee.findAll({
      where: { emp_department_id: 9, is_active: 1 },
      attributes: ['id'],
      transaction,
    })

    const hrIds = hrEmployees.map((e: any) => e.id)

    await notificationCreateUseCase(
      {
        template_id: template?.id,
        created_by: input.emp_id,
        hr_employee: hrIds,
        code,
        customer_name: employeeName?.employee_name || '',
        entity_id: leavePlanID,
        module_url: `${FRONT_ENDPOINT}/${leavePlansCreate}`,
        header_message: template?.header_message,
        message: newMessage,
        status: 'Pending',
        is_active: 1,
      },
      MySqlNotificationsRepository,
      transaction,
      MySqlRulesRepository,
    )

    const approvers: PostApiV1LeavePlansBodyApproverItem[] = hrIds.map(
      (id) => ({
        emp_id: id,
        is_active: 0,
        query_id: leavePlanID,
      }),
    )

    if (approvers.length) {
      await leaveRepo.createQueryApprover(approvers, leavePlanID, transaction)
    }
  }

  // ===============================
  // ROUTING — SUPERVISOR
  // ===============================
  else {
    await notificationCreateUseCase(
      {
        template_id: template?.id,
        created_by: input.emp_id,
        reporting_manager: supervisorId,
        code,
        customer_name: employeeName?.employee_name || '',
        entity_id: leavePlanID,
        module_url: `${FRONT_ENDPOINT}/${leavePlansCreate}`,
        header_message: template?.header_message,
        message: newMessage,
        status: 'Pending',
        is_active: 1,
      },
      MySqlNotificationsRepository,
      transaction,
      MySqlRulesRepository,
    )

    const approvers: PostApiV1LeavePlansBodyApproverItem[] = supervisorId
      ? [
          {
            emp_id: supervisorId,
            is_active: 0,
            query_id: leavePlanID,
          },
        ]
      : []

    if (approvers.length) {
      await leaveRepo.createQueryApprover(approvers, leavePlanID, transaction)
    }
  }

  return { success: true }
}

export const leaveEditUseCase = async (
  id: number,
  input: PutApiV1LeavePlansIdBody,
  leaveRepo: Pick<
    mySqlLeavePlanRepoPort<Transaction>,
    'edit' | 'createQueryApprover' | 'updateQueryApprover'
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
) => {
  const { files } = (image as { files?: Express.Multer.File[] }) || {}

  const leavePlan = await leavePlansData.leavePlan.findOne({
    where: { id },
    order: [['code', 'DESC']],
  })

  const code = leavePlan?.code ?? ''

  // =====================
  // Upload files
  // =====================
  if (files && files.length > 0) {
    await uploadFiles({
      files,
      entityId: id,
      entityCode: code,
      entityType: 'leavePlan',
      model: leavePlansData.assignLeavePlanAttachment,
    })
  }

  await leaveRepo.edit(id, input, transaction)

  let notificationInput: PostApiV1NotificationsBody | null = null

  // =====================
  // Resolve employee + routing flag
  // =====================
  const empId = input.emp_id ?? leavePlan?.emp_id
  if (!empId) throw new Error('Employee ID not found')

  const employee = await leavePlansData.employee.findByPk(empId)
  if (!employee) throw new Error('Employee not found')

  const isDirectToManager = [31, 3].includes(
    Number(employee.emp_direct_supervisor_name_id),
  )

  // =====================================================
  // ✅ CASE 1 — Supervisor Approved → Notify HR
  // SKIPPED when supervisor is 31 or 3
  // =====================================================
  if (
    !isDirectToManager &&
    input.status_by_supervisor == 3 &&
    input.approved_by_supervisor != null
  ) {
    await leaveRepo.updateQueryApprover(id, transaction)

    const hrEmployees = await leavePlansData.employee.findAll({
      where: { emp_department_id: 9, is_active: 1 },
      attributes: ['id'],
    })

    const employeeIdsArray = hrEmployees.map((emp: { id: number }) => emp.id)

    const template = await notificationRepo.getTemplate(
      15,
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
      module_url: `${FRONT_ENDPOINT}/${leavePlansCreate}`,
      header_message: headerMessage,
      message: newMessage,
      status: 'Pending',
      is_active: 1,
    }

    if (employeeIdsArray.length) {
      const queryApprover = employeeIdsArray.map((hrEmpId) => ({
        emp_id: hrEmpId,
        is_active: 0,
        query_id: id,
      }))
      await leaveRepo.createQueryApprover(queryApprover, id, transaction)
    }
  }

  // =====================================================
  // ✅ CASE 2 — HR Approved → Notify Manager
  // ALSO USED when supervisor is 31/3 (direct jump)
  // =====================================================
  else if (input.status_by_hr == 3 && input.approved_by_hr) {
    await leaveRepo.updateQueryApprover(id, transaction)

    const template = await notificationRepo.getTemplate(
      15,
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
      module_url: `${FRONT_ENDPOINT}/${leavePlansCreate}`,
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
      await leaveRepo.createQueryApprover(
        managerIds.map((x) => ({ emp_id: x, is_active: 0, query_id: id })),
        id,
        transaction,
      )
    }
  }

  // =====================================================
  // ✅ CASE 3 — Manager Approved → Final
  // =====================================================
  else if (input.status_by_manager == 3 && input.approved_by_manager != null) {
    await leaveRepo.updateQueryApprover(id, transaction)

     const template = await notificationRepo.getTemplate(
          15,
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
          module_url: `${FRONT_ENDPOINT}/${leavePlansCreate}`,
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

  // =====================
  // Send notification
  // =====================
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

export const leaveListUseCase = async (
  page: number,
  pageSize: number,
  searchQueryByColumn: {},
  sortDirection: string,
  leaveRepo: Pick<mySqlLeavePlanRepoPort<Transaction>, 'list'>,
  start_date: string,
  end_date: string,
  transaction: Transaction,
  empId?: number,
  approver_id?: number,
) => {
  let parsedSearch: SearchParams = {}
  let multipleSort: TSort = []
  const date_field = 'created_at'
  const whereClause: any = { [Op.and]: [] }

  if (searchQueryByColumn) {
    parsedSearch = JSON.parse(searchQueryByColumn as string)
  }
  if (sortDirection) {
    multipleSort = JSON.parse(sortDirection)
  }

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

  const updatedList: string[] = Object.keys(leavePlansData.leavePlan.getAttributes())
  const models: TModelsArray[] = []

  // Employee filter
  const employeeWhere: any = { [Op.and]: [] }
  if (empId) {
    employeeWhere[Op.and].push({ id: empId })
  }

  // Include models
  const include: TModuleIncludedWithNested<TModelsArray> = []

  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }

  if (approver_id) {
    include.push({
      model: leavePlansData.leavePlanApprover,
      as: 'leavePlanApprover',
      attributes: ['id', 'emp_id', 'query_id', 'is_active'],
      required: true, // INNER JOIN → only approver records
      where: {
        emp_id: approver_id,
        // is_active: 1, // pending approvals only
      },
    })
  }

  include.push(
    {
      model: leavePlansData.mLeaveStatus,
      attributes: ['id', 'name'],
      as: 'leaveStatus',
      ...(statusWhereClause && { where: statusWhereClause }),
    },
    {
      model: leavePlansData.mLeaveStatus,
      attributes: ['id', 'name'],
      as: 'statusBySupervisor',
      ...(statusBySupervisorWhereClause && {
        where: statusBySupervisorWhereClause,
      }),
    },
    {
      model: leavePlansData.mLeaveStatus,
      attributes: ['id', 'name'],
      as: 'statusByManager',
      ...(statusByManagerWhereClause && { where: statusByManagerWhereClause }),
    },
    {
      model: leavePlansData.mLeaveStatus,
      attributes: ['id', 'name'],
      as: 'statusByHr',
      ...(statusByHrWhereClause && { where: statusByHrWhereClause }),
    },
    {
      model: leavePlansData.mLeaveRequestType,
      attributes: ['id', 'name'],
      as: 'requestType',
    },
    {
      model: leavePlansData.employee,
      as: 'requestedBy',
      attributes: [
        'id',
        'employee_name',
        'emp_direct_supervisor_name_id',
        'emp_department_id',
      ],
      where: employeeWhere,
      include: [
        {
          model: leavePlansData.department,
          as: 'empDepartment',
          attributes: ['id', 'name'],
          ...(parsedSearch?.departmentName && {
            where: { name: { [Op.like]: `%${parsedSearch.departmentName}%` } },
          }),
        },
      ],
    },
    {
      model: leavePlansData.employee,
      as: 'approvedByHr',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leavePlansData.employee,
      as: 'approvedByManager',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leavePlansData.employee,
      as: 'approvedBySupervisor',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leavePlansData.employee,
      as: 'rejectedBy',
      attributes: ['id', 'employee_name'],
    },
  )

  // Global search
  if (parsedSearch?.search) {
    const globalSearchCondition = {
      [Op.or]: [
        ...updatedList.map((column) => ({
          [column]: { [Op.like]: `%${parsedSearch.search}%` },
        })),
        { '$requestType.name$': { [Op.like]: `%${parsedSearch.search}%` } },
        { '$leaveStatus.name$': { [Op.like]: `%${parsedSearch.search}%` } },
        {
          '$approvedByHr.employee_name$': {
            [Op.like]: `%${parsedSearch.search}%`,
          },
        },
        {
          '$requestedBy.employee_name$': {
            [Op.like]: `%${parsedSearch.search}%`,
          },
        },
        {
          '$requestedBy.empDepartment.name$': {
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
    leaveRepo,
    transaction,
    include,
    start_date,
    end_date,
    date_field,
    whereClause,
  )

  return result
}

export const getSinglePlanUseCase = async (
  id: number,
  leaveRepo: Pick<mySqlLeavePlanRepoPort<Transaction>, 'getSingle'>,
  transaction: Transaction,
) => {
  const models: TModelsArray[] = [leavePlansData.mLeaveRequestType]
  let include: TModuleIncludedWithNested<TModelsArray> = []
  for (const item of models) {
    include.push({ model: item, attributes: ['id', 'name'] })
  }
  include.push(
    {
      model: leavePlansData.employee,
      as: 'approvedByHr',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leavePlansData.employee,
      as: 'approvedByManager',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leavePlansData.employee,
      as: 'approvedBySupervisor',
      attributes: ['id', 'employee_name'],
    },
    {
      model: leavePlansData.mLeaveStatus,
      attributes: ['id', 'name'],
      as: 'statusBySupervisor',
    },
    {
      model: leavePlansData.mLeaveStatus,
      attributes: ['id', 'name'],
      as: 'statusByManager',
    },
    {
      model: leavePlansData.mLeaveStatus,
      attributes: ['id', 'name'],
      as: 'leaveStatus',
    },
    {
      model: leavePlansData.leavePlanApprover,
      attributes: ['id', 'emp_id', 'query_id', 'is_active'],
      as: 'leavePlanApprover',
    },
  )
  include.push({
    model: leavePlansData.employee,
    as: 'rejectedBy',
    attributes: ['id', 'employee_name'],
    include: [
      {
        model: leavePlansData.department,
        attributes: ['id', 'name'],
      },
    ],
  })
  include.push({
    model: leavePlansData.employee,
    as: 'requestedBy',
    attributes: ['id', 'employee_name', 'emp_doc_cpr_expiry_date'],
    include: [
      {
        model: leavePlansData.department,
        attributes: ['id', 'name'],
      },
      {
        model: leavePlansData.employee,
        attributes: ['id', 'employee_name'],
        as: 'empSupervisorName',
      },
    ],
  })
  const query = await leaveRepo.getSingle(id, include, transaction)
  return query || 'Not found with this id'
}

export const getLeavePlanCountsUseCase = async (
  leaveRepo: Pick<mySqlLeavePlanRepoPort<Transaction>, 'getStatusCounts'>,
  transaction: Transaction,
  emp_id: number,
  start_date?: Date,
  end_date?: Date,
): Promise<StatusCount[]> => {
  return await leaveRepo.getStatusCounts(
    transaction,
    emp_id,
    start_date,
    end_date,
  )
}

const getNextCode = async (): Promise<string> => {
  const latestCode = await leavePlansData.leavePlan.findOne({
    order: [['id', 'DESC']],
  })
  const nextCodeNumber = latestCode ? latestCode.id + 1 : 1
  const nextCode = nextCodeNumber.toString().padStart(5, '0')
  return nextCode
}

/* ================================================================================================
 * B107 Leave plan per policy and year: blocks of consecutive days saved as Draft, submitted through
 * the leave plan workflow (Leave Plan Setting) or the policy workflow. Old CRM plans keep the flow above.
 * ================================================================================================ */

export type TLeavePlanDeps = Omit<TLeaveDeps, 'planRepo'> & { planRepo: mySqlLeavePlanRepoPort<Transaction> }

const planYearOf = (date: string) => Number(toIsoDate(date).slice(0, 4))

const loadEligiblePolicy = async (employeeId: number, policyId: number, deps: TLeavePlanDeps, transaction: Transaction) => {
  const employee = await deps.requestRepo.getEmployeeForLeave(employeeId, transaction)
  if (!employee) throw notFoundError('Employee', employeeId)
  const [policy] = await deps.policyRepo.listWithSettings([policyId], transaction)
  if (!policy?.leave_detail) throw notFoundError('Leave policy', policyId)
  if (!eligibleLeavePolicies([policy], employee, dayjs().format('YYYY-MM-DD')).length) {
    throw badRequestError('You are not eligible for this leave policy')
  }
  return { employee, policy }
}

const planSummary = async (employeeId: number, policy: HrPolicy, year: number, deps: TLeavePlanDeps, transaction: Transaction) => {
  const employee = (await deps.requestRepo.getEmployeeForLeave(employeeId, transaction))!
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const row = await deps.balanceRepo.findPolicyBalance(employeeId, policy.id, year, transaction)
  const previousRow = row ? null : await deps.balanceRepo.findPolicyBalance(employeeId, policy.id, year - 1, transaction)
  const balance = buildBalanceSnapshot({ policy, employee, year, today: dayjs().format('YYYY-MM-DD'), row, previousRow })
  const plans = await deps.planRepo.listEmployeePlans(employeeId, policy.id, year, transaction)
  const planned = plans
    .filter((p) => ![statuses.rejected, statuses.cancelled].includes(p.status_id))
    .reduce((total, p) => total + Number(p.working_days ?? 0), 0)
  // PENDING CONFIRMATION: "days total" = entitlement of the year (incl. rollover, additional, reserved)
  return { balance, plans, days_total: balance.total_days, days_planned: planned, days_left: Math.max(balance.total_days - planned, 0) }
}

/** Leave plan calendar of a policy and year: days total, days left and the planned blocks */
export const myLeavePlanUseCase = async (
  employeeId: number,
  query: { policy_id: number; year: number },
  deps: TLeavePlanDeps,
  transaction: Transaction,
) => {
  if (!Number.isInteger(query.policy_id) || query.policy_id < 1) throw badRequestError('Choose the leave policy')
  const { policy } = await loadEligiblePolicy(employeeId, query.policy_id, deps, transaction)
  const summary = await planSummary(employeeId, policy, query.year, deps, transaction)
  const approvals = new Map(
    (await deps.approvalRepo.getCurrentForEntities(LEAVE_ENTITY.plan, summary.plans.map((p) => p.id), transaction)).map((a) => [a.entity_id, a]),
  )
  return {
    policy: { id: policy.id, title: policy.title },
    year: query.year,
    days_total: summary.days_total,
    days_planned: summary.days_planned,
    days_left: summary.days_left,
    plans: summary.plans.map((plan) => ({ ...plan.toJSON(), ...describeApprovalStatus(approvals.get(plan.id)) })),
  }
}

/** Add a block of consecutive days (Draft) */
export const addLeavePlanBlockUseCase = async (
  employeeId: number,
  body: PostApiV1HrmsLeaveMyPlansBody,
  deps: TLeavePlanDeps,
  transaction: Transaction,
) => {
  const settings = await loadLeaveSettings(deps.settingRepo, transaction)
  if (!settings.planEnabled) throw badRequestError('Leave planning is not enabled')
  const { policy } = await loadEligiblePolicy(employeeId, body.policy_id, deps, transaction)
  const from = toIsoDate(body.from_date)
  const to = toIsoDate(body.to_date)
  if (to < from) throw badRequestError('End date must be on or after the start date')
  const year = body.plan_year ?? planYearOf(from)
  if (planYearOf(from) !== year || planYearOf(to) !== year) throw badRequestError(`The plan must be within ${year}`)

  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const active = [statuses.draft, statuses.pending, statuses.approved]
  if ((await deps.planRepo.findOverlappingPlans(employeeId, from, to, active, transaction)).length) {
    throw badRequestError('These days are already planned')
  }
  const calendar = await deps.requestRepo.getLeaveCalendar(transaction)
  const workingDays = countChargeableDays(from, to, { ...calendar, locationId: null }, {
    countWeekends: Boolean(policy.leave_detail.weekends_count),
    countHolidays: Boolean(policy.leave_detail.public_holidays_count),
  })
  if (!workingDays) throw badRequestError('The selected days do not contain any leave day')
  const summary = await planSummary(employeeId, policy, year, deps, transaction)
  if (workingDays > summary.days_left) throw badRequestError(`Only ${summary.days_left} day(s) are left to plan`)

  const plan = await deps.planRepo.createPolicyPlan(
    {
      emp_id: employeeId,
      req_id: policy.leave_detail.leave_type_id,
      policy_id: policy.id,
      plan_year: year,
      from_date: from,
      to_date: to,
      leave_days: dayjs(to).diff(dayjs(from), 'day') + 1,
      working_days: workingDays,
      remarks: body.remarks ?? undefined,
      code: await deps.planRepo.nextCode(transaction),
      status_id: statuses.draft,
      status_by_supervisor: statuses.draft,
      status_by_manager: statuses.draft,
    },
    transaction,
  )
  return { success: true, id: plan.id, working_days: workingDays, days_left: summary.days_left - workingDays }
}

/** Delete a draft or declined block */
export const deleteLeavePlanBlockUseCase = async (employeeId: number, id: number, deps: TLeavePlanDeps, transaction: Transaction) => {
  const plan = await deps.planRepo.getPlan(id, transaction)
  if (!plan || !plan.policy_id) throw notFoundError('Leave plan', id)
  if (plan.emp_id !== employeeId) throw forbiddenError('You can only delete your own leave plan')
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  if (![statuses.draft, statuses.rejected].includes(plan.status_id)) throw badRequestError('Only draft or declined plans can be deleted')
  await deps.planRepo.deletePlan(id, transaction)
  return { success: true }
}

const notifyPlan = async (
  eventKey: string,
  recipientIds: (number | null | undefined)[],
  plan: { id: number; code: string; from_date: string; to_date: string; working_days: number; policy?: { title: string } | null },
  employeeName: string,
  actorId: number,
  deps: TLeavePlanDeps,
  transaction: Transaction,
) =>
  sendHrNotification(
    {
      eventKey,
      recipientIds,
      entityId: plan.id,
      code: plan.code,
      subjectName: employeeName,
      modulePath: LEAVE_FRONT_URLS.plans,
      createdBy: actorId,
      replacements: {
        '#EmployeeName': employeeName,
        '#UserName': (await deps.approvalRepo.getEmployee(actorId, transaction))?.employee_name ?? '',
        '#PolicyName': plan.policy?.title,
        '#StartDate': toIsoDate(plan.from_date),
        '#EndDate': toIsoDate(plan.to_date),
        '#Days': plan.working_days,
      },
    },
    deps.notificationRepo,
    transaction,
  )

const finalizePlan = async (planId: number, decision: 'approved' | 'rejected', actorId: number, deps: TLeavePlanDeps, transaction: Transaction) => {
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const statusId = decision === 'approved' ? statuses.approved : statuses.rejected
  await deps.planRepo.updatePlan(
    planId,
    { status_id: statusId, status_by_supervisor: statusId, status_by_manager: statusId, ...(decision === 'approved' ? { approved_by_manager: actorId } : { rejected_by: actorId }) },
    transaction,
  )
  const plan = (await deps.planRepo.getPlan(planId, transaction))!
  await notifyPlan(decision === 'approved' ? LEAVE_EVENTS.planApproved : LEAVE_EVENTS.planDeclined, [plan.emp_id], plan, plan.requestedBy?.employee_name ?? '', actorId, deps, transaction)
}

const afterPlanStep = async (planId: number, outcome: TApprovalOutcome, actorId: number, deps: TLeavePlanDeps, transaction: Transaction) => {
  if (outcome.status === 'approved') return finalizePlan(planId, 'approved', actorId, deps, transaction)
  if (outcome.status === 'declined') return finalizePlan(planId, 'rejected', actorId, deps, transaction)
  const plan = (await deps.planRepo.getPlan(planId, transaction))!
  await notifyPlan(LEAVE_EVENTS.planApprovalPending, outcome.notifyIds, plan, plan.requestedBy?.employee_name ?? '', actorId, deps, transaction)
}

/** Submit every draft block of the policy and year for approval */
export const submitLeavePlanUseCase = async (
  employeeId: number,
  body: PostApiV1HrmsLeaveMyPlansSubmitBody,
  deps: TLeavePlanDeps,
  transaction: Transaction,
) => {
  const { policy } = await loadEligiblePolicy(employeeId, body.policy_id, deps, transaction)
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  const settings = await loadLeaveSettings(deps.settingRepo, transaction)
  const drafts = (await deps.planRepo.listEmployeePlans(employeeId, policy.id, body.plan_year, transaction)).filter((p) => p.status_id === statuses.draft)
  if (!drafts.length) throw badRequestError('There is no draft plan to submit')
  const workflowId = settings.planWorkflowId ?? policy.approval_workflow_id

  const results = []
  for (const plan of drafts) {
    await deps.planRepo.updatePlan(plan.id, { status_id: statuses.pending, status_by_supervisor: statuses.pending, status_by_manager: statuses.pending }, transaction)
    if (!workflowId) {
      // PENDING CONFIRMATION: without a plan / policy workflow the plan is approved at once
      await finalizePlan(plan.id, 'approved', employeeId, deps, transaction)
      results.push({ id: plan.id, status: 'approved' })
      continue
    }
    const outcome = await startApproval(
      {
        moduleCode: LEAVE_MODULE_CODES.plan,
        entityType: LEAVE_ENTITY.plan,
        entityId: plan.id,
        workflowId,
        policyId: policy.id,
        requesterId: employeeId,
        initiatedBy: employeeId,
      },
      deps.approvalRepo,
      transaction,
    )
    await afterPlanStep(plan.id, outcome, employeeId, deps, transaction)
    results.push({ id: plan.id, status: outcome.status })
  }
  return { success: true, plans: results }
}

const loadPendingPlan = async (id: number, deps: TLeavePlanDeps, transaction: Transaction) => {
  const plan = await deps.planRepo.getPlan(id, transaction)
  if (!plan || !plan.policy_id) throw notFoundError('Leave plan', id)
  const statuses = await deps.requestRepo.getLeaveStatuses(transaction)
  if (plan.status_id !== statuses.pending) throw badRequestError('Only submitted plans can be approved or declined')
  return plan
}

export const approveLeavePlanUseCase = async (id: number, input: { actorId: number; comment?: string | null }, deps: TLeavePlanDeps, transaction: Transaction) => {
  await loadPendingPlan(id, deps, transaction)
  const outcome = await approveStep({ entityType: LEAVE_ENTITY.plan, entityId: id, actorId: input.actorId, comment: input.comment }, deps.approvalRepo, transaction)
  await afterPlanStep(id, outcome, input.actorId, deps, transaction)
  return { success: true, status: outcome.status }
}

export const declineLeavePlanUseCase = async (id: number, input: { actorId: number; comment?: string | null }, deps: TLeavePlanDeps, transaction: Transaction) => {
  await loadPendingPlan(id, deps, transaction)
  const outcome = await declineStep({ entityType: LEAVE_ENTITY.plan, entityId: id, actorId: input.actorId, comment: input.comment }, deps.approvalRepo, transaction)
  await afterPlanStep(id, outcome, input.actorId, deps, transaction)
  return { success: true, status: outcome.status }
}

/** Leave Plan History (policy based and old CRM plans) */
export const leavePlanHistoryUseCase = async (
  query: TPaged<GetApiV1HrmsLeavePlansHistoryParams>,
  deps: Pick<TLeavePlanDeps, 'planRepo' | 'approvalRepo'>,
  transaction: Transaction,
) => {
  const parsedSearch: SearchParams = query.searchQuery ? JSON.parse(query.searchQuery) : {}
  const multipleSort: TSort = query.sortDirection ? JSON.parse(query.sortDirection) : [['from_date', 'DESC']]
  const conditions: WhereOptions[] = []
  if (query.employee_id) conditions.push({ emp_id: query.employee_id })
  if (query.policy_id) conditions.push({ policy_id: query.policy_id })
  if (query.plan_year) conditions.push({ plan_year: query.plan_year })
  if (query.status_id) conditions.push({ status_id: query.status_id })
  const result = await searchSortAndPaginate(
    parsedSearch,
    query.page,
    query.pageSize,
    multipleSort,
    Object.keys(leavePlansData.leavePlan.getAttributes()),
    { list: deps.planRepo.listPlanHistory },
    transaction,
    [
      { model: leavePlansData.employee, as: 'requestedBy', attributes: ['id', 'code', 'employee_name', 'profile_image'], include: [{ model: leavePlansData.department, as: 'empDepartment', attributes: ['id', 'name'] }] },
      { model: leavePlansData.hrPolicy, as: 'policy', attributes: ['id', 'title'] },
      { model: leavePlansData.mLeaveRequestType, as: 'requestType', attributes: ['id', 'name'] },
      { model: leavePlansData.mLeaveStatus, as: 'leaveStatus', attributes: ['id', 'name'] },
    ] as TModuleIncludedWithNested<TModelsArray>,
    '',
    '',
    '',
    { [Op.and]: conditions } as unknown as TWhereClause,
  )
  const approvals = new Map(
    (await deps.approvalRepo.getCurrentForEntities(LEAVE_ENTITY.plan, result.rows.filter((p: LeavePlan) => p.policy_id).map((p: LeavePlan) => p.id), transaction)).map(
      (a) => [a.entity_id, a],
    ),
  )
  return {
    count: result.count,
    rows: result.rows.map((plan: LeavePlan) => ({
      ...plan.toJSON(),
      leave_type: plan.policy?.title ?? plan.requestType?.name ?? null,
      is_legacy: !plan.policy_id,
      ...describeApprovalStatus(approvals.get(plan.id)),
    })),
  }
}
