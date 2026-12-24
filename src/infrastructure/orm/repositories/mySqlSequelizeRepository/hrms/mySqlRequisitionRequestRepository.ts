import { orgSql } from '@/infrastructure/orm/sqlize/orgScope'
import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Op, QueryTypes, Transaction, WhereOptions } from 'sequelize'
import {
  mySqlRequisitionRequestRepoPort,
  TDateRange,
} from '@/application/port/mysql/hrms/mySqlRequisitionRequestRepoPort'
import { RequisitionRequest } from '@/infrastructure/orm/sqlize/models/RequisitionRequest'
import { RequisitionRequestEmployee } from '@/infrastructure/orm/sqlize/models/RequisitionRequestEmployee'
import { RequisitionTransaction } from '@/infrastructure/orm/sqlize/models/RequisitionTransaction'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrPolicyCustomField } from '@/infrastructure/orm/sqlize/models/HrPolicyCustomField'
import { HrExpensePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExpensePolicyDetail'
import { HrServicePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrServicePolicyDetail'
import { HrComment } from '@/infrastructure/orm/sqlize/models/HrComment'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { ApprovalRequestStep } from '@/infrastructure/orm/sqlize/models/ApprovalRequestStep'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import { isHrAdmin } from './hrAdminAccess'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'
import { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { Currency } from '@/infrastructure/orm/sqlize/models/Currency'

const employeeAttributes = ['id', 'code', 'employee_name', 'profile_image', 'emp_comm_business_email']

const employeeInclude = {
  model: Employee,
  as: 'employee',
  attributes: employeeAttributes,
  include: [
    { model: Department, as: 'empDepartment', attributes: ['id', 'name'] },
    { model: Designation, as: 'empDesignation', attributes: ['id', 'name'] },
  ],
}

const appliedRange = (range: TDateRange, column = 'applied_at') => {
  const parts: WhereOptions[] = []
  if (range.from)
    parts.push({ [column]: { [Op.gte]: `${range.from} 00:00:00` } })
  if (range.to) parts.push({ [column]: { [Op.lte]: `${range.to} 23:59:59` } })
  return parts
}

/** raw SQL date filter on a column with replacements :from / :to */
const sqlRange = (range: TDateRange, column: string) =>
  `${range.from ? ` and ${column} >= :from` : ''}${
    range.to ? ` and ${column} <= :to` : ''
  }`

const rangeReplacements = (range: TDateRange) => ({
  from: `${range.from ?? ''} 00:00:00`,
  to: `${range.to ?? ''} 23:59:59`,
})

export const MySqlRequisitionRequestRepository: mySqlRequisitionRequestRepoPort<Transaction> =
  {
    list: async (filters, transaction) => {
      const and: WhereOptions[] = [...appliedRange(filters)]
      if (filters.request_type) and.push({ request_type: filters.request_type })
      if (filters.status) and.push({ status: filters.status })
      if (filters.recall_status)
        and.push({ recall_status: filters.recall_status })
      if (filters.policy_id) and.push({ policy_id: filters.policy_id })
      if (filters.employee_id) and.push({ employee_id: filters.employee_id })
      if (filters.search) {
        const like = { [Op.like]: `%${filters.search}%` }
        and.push({
          [Op.or]: [
            { '$employee.employee_name$': like },
            { '$employee.code$': like },
            { '$policy.title$': like },
            { code: like },
          ],
        })
      }
      return RequisitionRequest.findAndCountAll({
        where: { [Op.and]: and },
        attributes: [
          'id',
          'code',
          'request_type',
          'policy_id',
          'employee_id',
          'amount',
          'currency_id',
          'request_date',
          'overtime_hours',
          'status',
          'applied_at',
          'recall_status',
          'recall_reason',
          'recall_requested_at',
          'completed_at',
          'receipt_confirmed_at',
        ],
        include: [
          employeeInclude,
          {
            model: HrPolicy,
            as: 'policy',
            attributes: ['id', 'title', 'policy_type'],
          },
          {
            model: Currency,
            as: 'currency',
            attributes: ['id', 'currency_code', 'symbol'],
          },
        ],
        order: [['applied_at', 'DESC']],
        offset: (filters.page - 1) * filters.pageSize,
        limit: filters.pageSize,
        distinct: true,
        subQuery: false,
        transaction,
      })
    },

    getSingle: async (id, transaction) =>
      RequisitionRequest.findByPk(id, {
        include: [
          employeeInclude,
          {
            model: HrPolicy,
            as: 'policy',
            attributes: [
              'id',
              'code',
              'title',
              'description',
              'policy_type',
              'approval_workflow_id',
              'require_proof',
            ],
            include: [
              {
                model: HrExpensePolicyDetail,
                as: 'hr_expense_policy_details',
                attributes: [
                  'enable_confirm_receipt',
                  'amount_type',
                  'interval_type',
                ],
              },
              {
                model: HrServicePolicyDetail,
                as: 'hr_service_policy_details',
                attributes: [
                  'allow_attach_employees',
                  'require_signed_copy',
                  'content',
                  'sla_response_hours',
                  'sla_completion_hours',
                ],
              },
              {
                model: HrPolicyCustomField,
                as: 'hr_policy_custom_fields',
                attributes: ['id', 'label', 'field_type', 'sort_order'],
              },
            ],
          },
          {
            model: Currency,
            as: 'currency',
            attributes: ['id', 'currency_code', 'symbol'],
          },
          {
            model: RequisitionRequestEmployee,
            as: 'requisition_request_employees',
            attributes: ['id', 'employee_id'],
            include: [
              {
                model: Employee,
                as: 'employee',
                attributes: ['id', 'code', 'employee_name'],
              },
            ],
          },
          {
            model: RequisitionTransaction,
            as: 'requisition_transactions',
            attributes: [
              'id',
              'amount',
              'currency_id',
              'payment_method',
              'payment_reference',
              'effective_month',
              'paid_at',
              'status',
            ],
            include: [
              {
                model: Currency,
                as: 'currency',
                attributes: ['id', 'currency_code', 'symbol'],
              },
            ],
          },
        ],
        transaction,
      }),

    create: async (data, userId, transaction) =>
      RequisitionRequest.create(
        { ...data, created_by: userId },
        { transaction },
      ),

    update: async (id, data, userId, transaction) => {
      await RequisitionRequest.update(
        { ...data, updated_by: userId },
        { where: { id }, transaction },
      )
    },

    saveAttachedEmployees: async (requestId, employeeIds, transaction) => {
      await RequisitionRequestEmployee.destroy({
        where: { requisition_request_id: requestId },
        transaction,
      })
      if (employeeIds.length) {
        await RequisitionRequestEmployee.bulkCreate(
          employeeIds.map((employee_id) => ({
            requisition_request_id: requestId,
            employee_id,
          })),
          { transaction },
        )
      }
    },

    getEmployee: async (id, transaction) =>
      Employee.findByPk(id, {
        include: [
          {
            model: Department,
            as: 'empDepartment',
            attributes: ['id', 'name', 'hod_employee_id'],
          },
          {
            model: Designation,
            as: 'empDesignation',
            attributes: ['id', 'name'],
          },
          {
            model: MJobRoles,
            as: 'employeeJobRoles',
            attributes: ['id', 'name'],
          },
          {
            model: EmployeeBankDetails,
            as: 'bankDetails',
            attributes: ['id', 'account_no'],
            include: [
              { model: MBanks, as: 'banks', attributes: ['id', 'name'] },
            ],
          },
        ],
        transaction,
      }),

    findExistingEmployeeIds: async (ids, transaction) => {
      if (!ids.length) return []
      const rows = await Employee.findAll({
        where: { id: { [Op.in]: ids }, is_active: 1 },
        attributes: ['id'],
        raw: true,
        transaction,
      })
      return rows.map((r) => r.id)
    },

    getCurrentContract: async (employeeId, transaction) =>
      EmployeeContract.findOne({
        where: { employee_id: employeeId, is_current: 1 },
        order: [['id', 'DESC']],
        transaction,
      }),

    getModuleId: async (code, transaction) => {
      const module = await Module.findOne({
        where: { code },
        attributes: ['id'],
        raw: true,
        transaction,
      })
      return module?.id ?? null
    },

    getWorkflow: async (id, transaction) =>
      ApprovalWorkflow.findByPk(id, {
        include: [
          {
            model: ApprovalWorkflowStep,
            as: 'approval_workflow_steps',
            where: { is_active: 1 },
            required: false,
          },
        ],
        order: [
          [
            { model: ApprovalWorkflowStep, as: 'approval_workflow_steps' },
            'step_order',
            'ASC',
          ],
        ],
        transaction,
      }),

    getDepartmentHod: async (departmentId, transaction) => {
      const department = await Department.findByPk(departmentId, {
        attributes: ['id', 'hod_employee_id'],
        raw: true,
        transaction,
      })
      return department?.hod_employee_id ?? null
    },

    createApproval: async (data, steps, userId, transaction) => {
      await ApprovalRequest.update(
        { is_current: 0 },
        {
          where: {
            entity_type: data.entity_type,
            entity_id: data.entity_id,
            is_current: 1,
          },
          transaction,
        },
      )
      const approval = await ApprovalRequest.create(
        { ...data, status: 'pending', is_current: 1, created_by: userId },
        { transaction },
      )
      await ApprovalRequestStep.bulkCreate(
        steps.map((step) => ({
          ...step,
          approval_request_id: approval.id,
          status: 'pending',
        })),
        { transaction },
      )
      return approval
    },

    getApproval: async (entityType, entityId, transaction) =>
      ApprovalRequest.findOne({
        where: { entity_type: entityType, entity_id: entityId, is_current: 1 },
        include: [
          {
            model: ApprovalWorkflow,
            as: 'workflow',
            attributes: [
              'id',
              'name',
              'show_approval_comment',
              'approval_comment_required',
              'show_decline_comment',
              'decline_comment_required',
              'maker_checker_enabled',
            ],
          },
          {
            model: ApprovalRequestStep,
            as: 'approval_request_steps',
            include: [
              {
                model: Employee,
                as: 'approver',
                attributes: ['id', 'code', 'employee_name'],
              },
              {
                model: Employee,
                as: 'acted_by_ref',
                attributes: ['id', 'code', 'employee_name'],
              },
              {
                model: ApprovalWorkflowStep,
                as: 'workflow_step',
                attributes: [
                  'id',
                  'approver_type',
                  'department_id',
                  'designation_id',
                  'job_role_id',
                ],
              },
            ],
          },
        ],
        order: [
          [
            { model: ApprovalRequestStep, as: 'approval_request_steps' },
            'step_order',
            'ASC',
          ],
        ],
        transaction,
      }),

    updateApproval: async (id, data, transaction) => {
      await ApprovalRequest.update(data, { where: { id }, transaction })
    },

    updateApprovalStep: async (id, data, transaction) => {
      await ApprovalRequestStep.update(data, { where: { id }, transaction })
    },

    findRoleCandidates: async (role, transaction) => {
      const where: WhereOptions<Employee> = { is_active: 1 }
      if (role.department_id)
        Object.assign(where, { emp_department_id: role.department_id })
      if (role.designation_id)
        Object.assign(where, { emp_designation_id: role.designation_id })
      if (role.job_role_id)
        Object.assign(where, { job_role_id: role.job_role_id })
      if (!role.department_id && !role.designation_id && !role.job_role_id)
        return []
      return Employee.findAll({
        where,
        attributes: ['id', 'employee_name'],
        order: [['employee_name', 'ASC']],
        limit: 50,
        raw: true,
        transaction,
      })
    },

    // shared with the other HRMS modules (Leave, Approval workflows)
    isHrAdmin: (employeeId, transaction) => isHrAdmin(employeeId, transaction),

    listComments: async (entityType, entityId, transaction) =>
      HrComment.findAll({
        where: { entity_type: entityType, entity_id: entityId, is_active: 1 },
        attributes: ['id', 'comment', 'employee_id', 'created_at'],
        include: [
          {
            model: Employee,
            as: 'employee',
            attributes: ['id', 'code', 'employee_name', 'profile_image'],
          },
        ],
        order: [['created_at', 'ASC']],
        transaction,
      }),

    addComment: async (
      entityType,
      entityId,
      employeeId,
      comment,
      transaction,
    ) =>
      HrComment.create(
        {
          entity_type: entityType,
          entity_id: entityId,
          employee_id: employeeId,
          comment,
          is_active: 1,
        },
        { transaction },
      ),

    createTransaction: async (data, userId, transaction) =>
      RequisitionTransaction.create(
        { ...data, created_by: userId },
        { transaction },
      ),

    listTransactions: async (filters, transaction) => {
      const and: WhereOptions[] = [...appliedRange(filters, 'paid_at')]
      if (filters.payment_method)
        and.push({ payment_method: filters.payment_method })
      if (filters.search) {
        const like = { [Op.like]: `%${filters.search}%` }
        and.push({
          [Op.or]: [
            { payment_reference: like },
            { '$requisition_request.code$': like },
            { '$requisition_request.employee.employee_name$': like },
            { '$requisition_request.policy.title$': like },
          ],
        })
      }
      return RequisitionTransaction.findAndCountAll({
        where: { [Op.and]: and },
        include: [
          {
            model: Currency,
            as: 'currency',
            attributes: ['id', 'currency_code', 'symbol'],
          },
          {
            model: RequisitionRequest,
            as: 'requisition_request',
            attributes: [
              'id',
              'code',
              'request_type',
              'employee_id',
              'policy_id',
            ],
            include: [
              {
                model: Employee,
                as: 'employee',
                attributes: ['id', 'code', 'employee_name'],
              },
              { model: HrPolicy, as: 'policy', attributes: ['id', 'title'] },
            ],
          },
        ],
        order: [
          ['paid_at', 'DESC'],
          ['id', 'DESC'],
        ],
        offset: (filters.page - 1) * filters.pageSize,
        limit: filters.pageSize,
        distinct: true,
        subQuery: false,
        transaction,
      })
    },

    sumUsedAmount: async (employeeId, policyId, range, transaction) => {
      const total = await RequisitionRequest.sum('amount', {
        where: {
          [Op.and]: [
            {
              employee_id: employeeId,
              policy_id: policyId,
              status: { [Op.in]: ['pending', 'approved', 'paid'] },
            },
            ...appliedRange(range),
          ],
        },
        transaction,
      })
      return Number(total) || 0
    },

    dashboard: async (range, transaction) => {
      const sequelize = RequisitionRequest.sequelize!
      type TRow = Record<string, string | number | null>
      const run = (sql: string) =>
        sequelize.query(sql, {
          replacements: rangeReplacements(range),
          type: QueryTypes.SELECT,
          transaction,
        }) as Promise<TRow[]>
      const num = (value: unknown) => Number(value) || 0
      const text = (value: unknown) =>
        value === null || value === undefined ? null : String(value)
      const requestRange = sqlRange(range, 'r.applied_at') + orgSql(sequelize, 'r.employee_id')
      // one after another: queries of one transaction share a single connection
      const counts = await run(
        `select r.request_type, r.status, count(*) as total from requisition_requests r where 1 = 1${requestRange} group by r.request_type, r.status`,
      )
      const [transactions] = await run(
        `select count(*) as total, coalesce(sum(t.amount * coalesce(t.exchange_rate, 1)), 0) as amount
       from requisition_transactions t where t.status = 'paid'${sqlRange(
         range,
         't.paid_at',
       )}${orgSql(sequelize, '(select rq.employee_id from requisition_requests rq where rq.id = t.requisition_request_id)')}`,
      )
      const perPolicy = await run(
        `select p.id as policy_id, p.title, p.policy_type, count(*) as total
       from requisition_requests r join ${CRM_SCHEMA}.hr_policies p on p.id = r.policy_id
       where 1 = 1${requestRange} group by p.id, p.title, p.policy_type order by total desc limit 12`,
      )
      const amountPerMonth = await run(
        `select date_format(t.paid_at, '%Y-%m') as month, sum(t.amount * coalesce(t.exchange_rate, 1)) as amount, count(*) as total
       from requisition_transactions t where t.status = 'paid' and t.paid_at is not null${sqlRange(
         range,
         't.paid_at',
       )}${orgSql(sequelize, '(select rq.employee_id from requisition_requests rq where rq.id = t.requisition_request_id)')}
       group by month order by month`,
      )
      const departments = await run(
        `select d.id as department_id, d.name, count(*) as total, coalesce(sum(r.amount), 0) as amount
       from requisition_requests r join ${CRM_SCHEMA}.employees e on e.id = r.employee_id left join ${CRM_SCHEMA}.m_department d on d.id = e.emp_department_id
       where r.request_type = 'expense'${requestRange} group by d.id, d.name order by total desc limit 8`,
      )
      return {
        counts: counts.map((r) => ({
          request_type: String(r.request_type),
          status: String(r.status),
          total: num(r.total),
        })),
        transactions: {
          total: num(transactions?.total),
          amount: num(transactions?.amount),
        },
        per_policy: perPolicy.map((r) => ({
          policy_id: num(r.policy_id),
          title: String(r.title),
          policy_type: String(r.policy_type),
          total: num(r.total),
        })),
        amount_per_month: amountPerMonth.map((r) => ({
          month: String(r.month),
          amount: num(r.amount),
          total: num(r.total),
        })),
        departments: departments.map((r) => ({
          department_id: r.department_id === null ? null : num(r.department_id),
          name: text(r.name),
          total: num(r.total),
          amount: num(r.amount),
        })),
      }
    },
  }
