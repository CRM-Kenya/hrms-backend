import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { FindAndCountOptions, Op, QueryTypes, Sequelize, Transaction } from 'sequelize'
import {
  PostApiV1LeaveRequestBody,
  PostApiV1LeaveRequestBodyAirTicketDetailsItem,
  PostApiV1LeaveRequestBodyApproverItem,
  PutApiV1LeaveRequestIdBody,
  PutApiV1LeaveRequestIdBodyAirTicketDetailsItem,
} from '@/domain/types/models/api.schemas'
import { sequelize } from '../../sqlize'
import { MAirlines } from '../../sqlize/models/MAirlines'
import { mySqlLeaveRequestRepoPort } from '@/application/port/mysql/mySqlLeaveRequestRepoPort'
import { LeaveRequest } from '../../sqlize/models/LeaveRequest'
import { AirTicketDetails } from '../../sqlize/models/AirTicketDetails'
import { AirTicketPassage } from '../../sqlize/models/AirTicketPassage'
import { MCountries } from '../../sqlize/models/MCountries'
import { MLeaveStatus } from '../../sqlize/models/MLeaveStatus'
import { formatDateRange } from '@/application/utils/common/date'
import { LeaveReqApprover } from '../../sqlize/models/LeaveReqApprover'
import { TLeaveCountRow, TLeaveEmployee, TLeaveStatusIds } from '@/application/port/mysql/mySqlLeaveRequestRepoPort'
import { Employee } from '../../sqlize/models/Employee'
import { Designation } from '../../sqlize/models/Designation'
import { Department } from '../../sqlize/models/Department'
import { HrPolicy } from '../../sqlize/models/HrPolicy'
import { HrLeavePolicyDetail } from '../../sqlize/models/HrLeavePolicyDetail'
import { HrPolicyPaygrade } from '../../sqlize/models/HrPolicyPaygrade'
import { MLeaveRequestType } from '../../sqlize/models/MLeaveRequestType'
import { WeekdaySetting } from '../../sqlize/models/WeekdaySetting'
import { WeekendSetting } from '../../sqlize/models/WeekendSetting'
import { HolidaySetting } from '../../sqlize/models/HolidaySetting'
import { LeaveDayAdjustment } from '../../sqlize/models/LeaveDayAdjustment'
import { LeaveDayAdjustmentEmployee } from '../../sqlize/models/LeaveDayAdjustmentEmployee'
import { AssignLeaveRequestAttachment } from '../../sqlize/models/AssignLeaveRequestAttachment'
import { StatusTransitionLog } from '../../sqlize/models/StatusTransitionLog'
import { Organization } from '../../sqlize/models/Organization'
import { HrBulkUploadLog } from '../../sqlize/models/HrBulkUploadLog'

const LEAVE_EMPLOYEE_ATTRIBUTES = [
  'id',
  'code',
  'employee_name',
  'profile_image',
  'emp_comm_business_email',
  'paygrade_id',
  'employment_status',
  'emp_per_gender',
  'emp_join_date',
  'contract_start_date',
  'confirmation_date',
  'emp_department_id',
  'emp_designation_id',
  'emp_direct_supervisor_name_id',
  'emp_doc_sponsor_id',
  'is_active',
]

// m_leave_status rows are matched by name, so existing ids of the CRM keep working
const LEAVE_STATUS_PATTERNS: Record<keyof TLeaveStatusIds, RegExp> = {
  pending: /^pending/i,
  approved: /^approv/i,
  rejected: /^(reject|declin)/i,
  cancelled: /^cancel/i,
  draft: /^draft/i,
}

const WEEK_DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
// PENDING CONFIRMATION: Saturday and Sunday when no weekday setting is active
const DEFAULT_WEEKEND_DAYS = [0, 6]

const yearRange = (year: number) => [`${year}-01-01`, `${year}-12-31`]

export const mySqlLeaveRequestRepository: mySqlLeaveRequestRepoPort<Transaction> =
  {
    create: async (
      input: PostApiV1LeaveRequestBody,
      transaction: Transaction,
    ) => {
      const createdLeaveRequest = await LeaveRequest.create(
        {
          ...input,
        },
        { transaction },
      )
      return createdLeaveRequest.id
    },

    createAirTicket: async (
      leaveRequest: PostApiV1LeaveRequestBodyAirTicketDetailsItem[],
      requestID: number,
      transaction: Transaction,
    ) => {
      for (const request of leaveRequest) {
        await AirTicketDetails.create(
          {
            ...request,
            leave_req_id: requestID,
          },
          {
            transaction,
          },
        )
      }
    },
    createQueryApprover: async (
      queryApprover: PostApiV1LeaveRequestBodyApproverItem[],
      queryID: number,
      transaction: Transaction,
    ) => {
      for (const queries of queryApprover) {
        const test = await LeaveReqApprover.create(
          {
            ...queries,
            leave_req_id: queryID,
          },
          {
            transaction,
          },
        )
      }
    },
    updateQueryApprover: async (
      leaveReqID: number,
      transaction: Transaction,
    ) => {
      const approvers = await LeaveReqApprover.findAll({
        where: { leave_req_id: leaveReqID },
        order: [['created_at', 'DESC']], // newest first
        transaction,
      })
      for (const approver of approvers) {
        await LeaveReqApprover.update(
          { is_active: 1, leave_req_id: leaveReqID }, // ✅ only fields to update
          {
            where: { id: approver.id }, // ✅ update this record only
            transaction,
          },
        )
      }
    },
    edit: async (
      id: number,
      input: PutApiV1LeaveRequestIdBody,
      transaction: Transaction,
    ) => {
      const request = await LeaveRequest.findOne({ where: { id } })
      if (request)
        await LeaveRequest.update({ ...input }, { where: { id }, transaction })
      else await LeaveRequest.create({ ...input }, { transaction })
    },

    editAirTicket: async (
      id: number,
      input: PutApiV1LeaveRequestIdBodyAirTicketDetailsItem[],
      transaction: Transaction,
    ) => {
      await AirTicketDetails.destroy({
        where: { leave_req_id: id },
        transaction,
      })
      for (const request of input) {
        await AirTicketDetails.create(
          {
            ...request,
            leave_req_id: id,
          },
          { transaction },
        )
      }
    },

    list: async (options: {}) => {
      const request = await LeaveRequest.findAndCountAll(options)
      return request
    },

    getAll: async (transaction: Transaction) => {
      return LeaveRequest.findAll({ transaction })
    },

    getSingle: async (id: number, include, transaction: Transaction) => {
      const query = await LeaveRequest.findByPk(id, {
        include,
        transaction,
      })
      const requestAdditional = await AirTicketDetails.findAll({
        where: {
          leave_req_id: id,
        },
        include: [
          {
            model: MAirlines,
            attributes: ['id', 'name'],
          },
        ],
        transaction,
      })
      // Fetch AirTicketPassage by emp_id
      let airTicketPassage = null
      if (query) {
        airTicketPassage = await AirTicketPassage.findAll({
          where: {
            emp_id: query.emp_id,
          },
          include: [
            {
              model: MCountries,
              as: 'fromCountry',
              attributes: ['id', 'name'],
            },
            {
              model: MCountries,
              as: 'toCountry',
              attributes: ['id', 'name'],
            },
          ],
          transaction,
        })
      }

      // Attached the related data to the response
      if (query) {
        query.dataValues.additional = requestAdditional
        query.dataValues.airTicketPassage = airTicketPassage
      }
      return query!
    },

    getStatusCounts: async (transaction, emp_id, start_date, end_date) => {
      const whereCondition = {
        ...(emp_id ? { emp_id } : {}),
        ...(start_date &&
          end_date && {
            created_at: {
              [Op.between]: Object.values(
                formatDateRange(start_date, end_date),
              ),
            },
          }),
      }
      const statusWiseResults = await MLeaveStatus.findAll({
        attributes: [
          'id',
          'name',
          [
            sequelize.fn('COUNT', sequelize.col('req_status.id')),
            'totalEntries',
          ],
        ],
        include: [
          {
            model: LeaveRequest,
            attributes: [],
            required: false,
            where: whereCondition,
          },
        ],
        group: ['MLeaveStatus.id'],
        transaction,
      })

      const totalEntries = statusWiseResults.reduce(
        (total, status) => total + (status.dataValues.totalEntries || 0),
        0,
      )

      const resultWithTotal = [
        ...statusWiseResults,
        {
          name: 'total',
          totalEntries,
        },
      ]

      return resultWithTotal
    },

    getAllLeaveRequests: async (
      emp_id: number,
      start_date: string,
      end_date: string,
      transaction: Transaction,
    ) => {
      return LeaveRequest.findAll({
        where: {
          emp_id,
          // [Op.or]: [
          //   {
          //     from_date: { [Op.between]: [start_date, end_date] },
          //   },
          //   {
          //     to_date: { [Op.between]: [start_date, end_date] },
          //   },
          //   {
          //     from_date: { [Op.lte]: start_date },
          //     to_date: { [Op.gte]: end_date },
          //   },
          // ],
          [Op.or]: [
            {
              [Op.and]: [
                Sequelize.literal(
                  `DATE(from_date) BETWEEN '${start_date}' AND '${end_date}'`,
                ),
              ],
            },
            {
              [Op.and]: [
                Sequelize.literal(
                  `DATE(to_date) BETWEEN '${start_date}' AND '${end_date}'`,
                ),
              ],
            },
            {
              [Op.and]: [
                Sequelize.literal(`DATE(from_date) <= '${start_date}'`),
                Sequelize.literal(`DATE(to_date) >= '${end_date}'`),
              ],
            },
          ],
        },
        include: [
          {
            model: MLeaveStatus,
            as: 'statusByManager',
            attributes: ['id', 'name'],
          },
        ],
        transaction,
      })
    },

    /* ---------------------------- B107 policy based leave ---------------------------- */
    getLeaveStatuses: async (transaction: Transaction) => {
      const statuses = await MLeaveStatus.findAll({ attributes: ['id', 'name'], order: [['id', 'ASC']], transaction })
      const ids = {} as TLeaveStatusIds
      for (const key of Object.keys(LEAVE_STATUS_PATTERNS) as (keyof TLeaveStatusIds)[]) {
        const status = statuses.find((s) => LEAVE_STATUS_PATTERNS[key].test(s.name.trim()))
        if (!status) throw new Error(`Leave status "${key}" is missing in m_leave_status (see B107 seed in 3_ddl.sql)`)
        ids[key] = status.id
      }
      return ids
    },

    getEmployeeForLeave: async (id: number, transaction: Transaction) => {
      return Employee.findByPk(id, { attributes: LEAVE_EMPLOYEE_ATTRIBUTES, raw: true, transaction }) as Promise<TLeaveEmployee | null>
    },

    getEmployeesForLeave: async (ids: number[], transaction: Transaction) => {
      if (!ids.length) return []
      return Employee.findAll({ where: { id: { [Op.in]: ids } }, attributes: LEAVE_EMPLOYEE_ATTRIBUTES, raw: true, transaction }) as Promise<TLeaveEmployee[]>
    },

    findEmployeesByCodes: async (codes: string[], transaction: Transaction) => {
      if (!codes.length) return []
      return Employee.findAll({ where: { code: { [Op.in]: codes } }, attributes: LEAVE_EMPLOYEE_ATTRIBUTES, raw: true, transaction }) as Promise<TLeaveEmployee[]>
    },

    getLeaveCalendar: async (transaction: Transaction) => {
      const weekday = await WeekdaySetting.findOne({ where: { is_active: 1 }, order: [['id', 'DESC']], transaction })
      const weekends = weekday
        ? await WeekendSetting.findAll({ where: { weekday_id: weekday.id, is_active: 1 }, attributes: ['name'], transaction })
        : []
      const weekendDays = [
        ...new Set(weekends.map((w) => WEEK_DAYS.indexOf(String(w.name).trim().slice(0, 3).toLowerCase())).filter((d) => d >= 0)),
      ]
      const holidays = await HolidaySetting.findAll({
        where: { is_active: 1, holiday_from: { [Op.ne]: null } },
        attributes: ['holiday_from', 'holiday_to', 'is_recurring', 'location_id', 'move_to_next_working_day'],
        raw: true,
        transaction,
      })
      return { weekendDays: weekday ? weekendDays : DEFAULT_WEEKEND_DAYS, holidays }
    },

    nextCode: async (transaction: Transaction) => {
      const latest = await LeaveRequest.findOne({ order: [['code', 'DESC']], attributes: ['code'], transaction })
      const next = (latest ? parseInt(latest.code, 10) || 0 : 0) + 1
      return next.toString().padStart(5, '0')
    },

    createPolicyRequest: async (input, transaction: Transaction) => {
      return LeaveRequest.create({ ...input }, { transaction })
    },

    updateRequest: async (id: number, input, transaction: Transaction) => {
      await LeaveRequest.update({ ...input }, { where: { id }, transaction })
    },

    getRequest: async (id: number, transaction: Transaction) => {
      return LeaveRequest.findByPk(id, {
        include: [
          {
            model: Employee,
            as: 'employee',
            attributes: LEAVE_EMPLOYEE_ATTRIBUTES,
            include: [
              { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
              { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
            ],
          },
          {
            model: HrPolicy,
            as: 'policy',
            include: [
              { model: HrLeavePolicyDetail, as: 'leave_detail' },
              { model: HrPolicyPaygrade, as: 'hr_policy_paygrades', separate: true },
            ],
          },
          { model: MLeaveRequestType, as: 'requestType', attributes: ['id', 'name'] },
          { model: MLeaveStatus, as: 'status', attributes: ['id', 'name'] },
          { model: Employee, as: 'relief_officer', attributes: ['id', 'code', 'employee_name', 'emp_direct_supervisor_name_id'] },
        ],
        transaction,
      })
    },

    getAttachments: async (id: number, transaction: Transaction) => {
      return AssignLeaveRequestAttachment.findAll({ where: { leave_request_id: id }, attributes: ['id', 'path'], transaction })
    },

    findOverlapping: async (empId, fromDate, toDate, statusIds, transaction: Transaction, excludeId?: number) => {
      return LeaveRequest.findAll({
        where: {
          emp_id: empId,
          status_id: { [Op.in]: statusIds },
          from_date: { [Op.lte]: toDate },
          to_date: { [Op.gte]: fromDate },
          ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
        },
        attributes: ['id', 'code', 'from_date', 'to_date', 'policy_id', 'req_type_id'],
        transaction,
      })
    },

    countApplications: async (empId, policyId, fromDate, toDate, statusIds, transaction: Transaction, excludeId?: number) => {
      return LeaveRequest.count({
        where: {
          emp_id: empId,
          policy_id: policyId,
          status_id: { [Op.in]: statusIds },
          from_date: { [Op.between]: [fromDate, toDate] },
          ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
        },
        transaction,
      })
    },

    listPolicyRequestDays: async (empId: number, policyId: number, year: number, transaction: Transaction) => {
      return LeaveRequest.findAll({
        where: { emp_id: empId, policy_id: policyId, from_date: { [Op.between]: yearRange(year) } },
        attributes: ['id', 'status_id', 'duration', 'duration_unit', 'total_days', 'from_date', 'to_date'],
        raw: true,
        transaction,
      })
    },

    findBlockedDays: async (empId, policyId, fromDate, toDate, transaction: Transaction) => {
      return LeaveDayAdjustment.findAll({
        where: { adjustment_type: 'blocked', is_active: 1, start_date: { [Op.lte]: toDate }, end_date: { [Op.gte]: fromDate } },
        include: [
          {
            model: LeaveDayAdjustmentEmployee,
            as: 'leave_day_adjustment_employees',
            attributes: [],
            required: true,
            where: { employee_id: empId, policy_id: policyId, is_active: 1 },
          },
        ],
        transaction,
      })
    },

    findApprovedByDate: async (column: 'from_date' | 'joining_date', date: string, statusId: number, transaction: Transaction) => {
      return LeaveRequest.findAll({
        where: { [column]: date, status_id: statusId, policy_id: { [Op.ne]: null } },
        include: [
          { model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name', 'emp_direct_supervisor_name_id', 'emp_department_id'] },
          { model: HrPolicy, as: 'policy', attributes: ['id', 'title'] },
        ],
        transaction,
      })
    },

    countForDashboard: async (groupBy: 'policy' | 'status' | 'month', year: number, transaction: Transaction) => {
      const [start, end] = yearRange(year)
      const sql = {
        policy: `select t.id as \`key\`, t.name as name, count(lr.id) as total
          from leave_request lr join ${CRM_SCHEMA}.m_leave_request_type t on t.id = lr.req_type_id
          where lr.from_date between :start and :end group by t.id, t.name order by total desc`,
        status: `select s.id as \`key\`, s.name as name, count(lr.id) as total
          from leave_request lr join ${CRM_SCHEMA}.m_leave_status s on s.id = lr.status_id
          where lr.from_date between :start and :end group by s.id, s.name order by s.id`,
        month: `select month(lr.from_date) as \`key\`, null as name, count(lr.id) as total
          from leave_request lr where lr.from_date between :start and :end group by month(lr.from_date) order by \`key\``,
      }[groupBy]
      const rows = await sequelize.query<TLeaveCountRow>(sql, { replacements: { start, end }, type: QueryTypes.SELECT, transaction })
      return rows.map((r) => ({ ...r, total: Number(r.total) }))
    },

    listEmployeeRequests: async (empId: number, transaction: Transaction) => {
      return LeaveRequest.findAll({
        where: { emp_id: empId },
        attributes: ['id', 'code', 'policy_id', 'req_type_id', 'status_id', 'from_date', 'to_date', 'joining_date', 'total_days', 'duration', 'duration_unit', 'source', 'created_at'],
        include: [
          { model: HrPolicy, as: 'policy', attributes: ['id', 'title'] },
          { model: MLeaveRequestType, as: 'requestType', attributes: ['id', 'name'] },
          { model: MLeaveStatus, as: 'status', attributes: ['id', 'name'] },
        ],
        order: [['from_date', 'DESC']],
        transaction,
      })
    },

    logStatusTransition: async (entityId: number, fromStatus: string, toStatus: string, userId: number | undefined, transaction: Transaction) => {
      await StatusTransitionLog.create(
        { module_name: 'leave_request', entity_id: entityId, from_status: fromStatus, to_status: toStatus, created_by: userId },
        { transaction },
      )
    },

    organizationExists: async (id: number, transaction: Transaction) => {
      return (await Organization.count({ where: { id }, transaction })) > 0
    },

    createBulkUploadLog: async (input, transaction: Transaction) => {
      return HrBulkUploadLog.create({ ...input }, { transaction })
    },

    updateBulkUploadLog: async (id: number, input, transaction: Transaction) => {
      await HrBulkUploadLog.update({ ...input }, { where: { id }, transaction })
    },

    listPolicyRequests: async (options: FindAndCountOptions) => {
      return LeaveRequest.findAndCountAll(options)
    },
  }
