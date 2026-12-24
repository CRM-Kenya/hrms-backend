import { Op, Transaction, WhereOptions, literal } from 'sequelize'
import {
  mySqlRequisitionPolicyRepoPort,
  TRequisitionLookupReference,
  TRequisitionPolicyType,
} from '@/application/port/mysql/hrms/mySqlRequisitionPolicyRepoPort'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrPolicyDesignation } from '@/infrastructure/orm/sqlize/models/HrPolicyDesignation'
import { HrPolicyDepartment } from '@/infrastructure/orm/sqlize/models/HrPolicyDepartment'
import { HrPolicyCurrency } from '@/infrastructure/orm/sqlize/models/HrPolicyCurrency'
import { HrPolicyMetadata } from '@/infrastructure/orm/sqlize/models/HrPolicyMetadata'
import { HrPolicyCustomField } from '@/infrastructure/orm/sqlize/models/HrPolicyCustomField'
import { HrExpensePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExpensePolicyDetail'
import { HrServicePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrServicePolicyDetail'
import { RequisitionRequest } from '@/infrastructure/orm/sqlize/models/RequisitionRequest'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Currency } from '@/infrastructure/orm/sqlize/models/Currency'

const referenceModels = {
  paygrade: Designation,
  department: Department,
  currency: Currency,
  workflow: ApprovalWorkflow,
}

const detailIncludes = [
  {
    model: HrPolicyDesignation,
    as: 'hr_policy_designations',
    attributes: ['id', 'designation_id', 'amount', 'min_amount', 'max_amount'],
    include: [
      { model: Designation, as: 'designation', attributes: ['id', 'name'] },
    ],
  },
  {
    model: HrPolicyDepartment,
    as: 'hr_policy_departments',
    attributes: ['id', 'department_id'],
    include: [
      { model: Department, as: 'department', attributes: ['id', 'name'] },
    ],
  },
  {
    model: HrPolicyCurrency,
    as: 'hr_policy_currencies',
    attributes: ['id', 'currency_id'],
    include: [
      {
        model: Currency,
        as: 'currency',
        attributes: ['id', 'currency_code', 'currency_name', 'symbol'],
      },
    ],
  },
  {
    model: HrPolicyMetadata,
    as: 'hr_policy_metadata',
    attributes: ['id', 'meta_key', 'meta_value'],
  },
  {
    model: HrPolicyCustomField,
    as: 'hr_policy_custom_fields',
    attributes: [
      'id',
      'label',
      'field_type',
      'options',
      'is_required',
      'sort_order',
    ],
    where: { is_active: 1 },
    required: false,
  },
  {
    model: HrExpensePolicyDetail,
    as: 'hr_expense_policy_details',
    attributes: {
      exclude: ['created_by', 'updated_by', 'created_at', 'updated_at'],
    },
  },
  {
    model: HrServicePolicyDetail,
    as: 'hr_service_policy_details',
    attributes: {
      exclude: ['created_by', 'updated_by', 'created_at', 'updated_at'],
    },
  },
  {
    model: ApprovalWorkflow,
    as: 'approval_workflow',
    attributes: ['id', 'name'],
  },
]

export const MySqlRequisitionPolicyRepository: mySqlRequisitionPolicyRepoPort<Transaction> =
  {
    list: async (
      { policy_type, page, pageSize, search, is_active },
      transaction,
    ) => {
      const where: WhereOptions<HrPolicy> = { policy_type }
      if (is_active !== undefined) Object.assign(where, { is_active })
      if (search)
        Object.assign(where, {
          [Op.or]: [
            { title: { [Op.like]: `%${search}%` } },
            { code: { [Op.like]: `%${search}%` } },
          ],
        })
      const rows = await HrPolicy.findAndCountAll({
        where,
        attributes: [
          'id',
          'code',
          'organization_id',
          'policy_type',
          'title',
          'description',
          'employee_category',
          'approval_workflow_id',
          'is_visible_to_all',
          'require_proof',
          'apply_all_paygrades',
          'apply_all_departments',
          'is_active',
          'created_at',
          [
            literal(
              '(select count(*) from requisition_requests r where r.policy_id = HrPolicy.id)',
            ),
            'requests_count',
          ],
        ],
        include: [
          {
            model: ApprovalWorkflow,
            as: 'approval_workflow',
            attributes: ['id', 'name'],
          },
        ],
        order: [['created_at', 'DESC']],
        offset: (page - 1) * pageSize,
        limit: pageSize,
        distinct: true,
        transaction,
      })
      return rows
    },

    getSingle: async (id, transaction) =>
      HrPolicy.findByPk(id, { include: detailIncludes, transaction }),

    findByTitle: async (policyType, title, transaction, excludeId) => {
      const where: WhereOptions<HrPolicy> = { policy_type: policyType, title }
      if (excludeId) Object.assign(where, { id: { [Op.ne]: excludeId } })
      return HrPolicy.findOne({ where, transaction })
    },

    create: async (header, userId, transaction) =>
      HrPolicy.create({ ...header, created_by: userId }, { transaction }),

    edit: async (id, header, userId, transaction) => {
      await HrPolicy.update(
        { ...header, updated_by: userId },
        { where: { id }, transaction },
      )
    },

    setCode: async (id, code, transaction) => {
      await HrPolicy.update({ code }, { where: { id }, transaction })
    },

    saveChildren: async (policyId, children, userId, transaction) => {
      const where = { policy_id: policyId }
      await HrPolicyDesignation.destroy({ where, transaction })
      await HrPolicyDepartment.destroy({ where, transaction })
      await HrPolicyCurrency.destroy({ where, transaction })
      await HrPolicyMetadata.destroy({ where, transaction })
      // custom fields keep their ids for the form values of existing requests: old ones are deactivated
      await HrPolicyCustomField.update({ is_active: 0 }, { where, transaction })

      const stamp = { policy_id: policyId, created_by: userId }
      if (children.paygrades.length)
        await HrPolicyDesignation.bulkCreate(
          children.paygrades.map((p) => ({ ...p, ...stamp })),
          { transaction },
        )
      if (children.department_ids.length) {
        await HrPolicyDepartment.bulkCreate(
          children.department_ids.map((department_id) => ({
            department_id,
            ...stamp,
          })),
          { transaction },
        )
      }
      if (children.currency_ids.length) {
        await HrPolicyCurrency.bulkCreate(
          children.currency_ids.map((currency_id) => ({
            currency_id,
            policy_id: policyId,
          })),
          { transaction },
        )
      }
      if (children.metadata.length)
        await HrPolicyMetadata.bulkCreate(
          children.metadata.map((m) => ({ ...m, ...stamp })),
          { transaction },
        )
      if (children.custom_fields.length) {
        await HrPolicyCustomField.bulkCreate(
          children.custom_fields.map((field, index) => ({
            ...field,
            sort_order: index + 1,
            is_active: 1,
            ...stamp,
          })),
          { transaction },
        )
      }

      if (children.expense) {
        const current = await HrExpensePolicyDetail.findOne({
          where,
          transaction,
        })
        if (current)
          await current.update(
            { ...children.expense, updated_by: userId },
            { transaction },
          )
        else
          await HrExpensePolicyDetail.create(
            { ...children.expense, ...stamp },
            { transaction },
          )
      }
      if (children.service) {
        const current = await HrServicePolicyDetail.findOne({
          where,
          transaction,
        })
        if (current)
          await current.update(
            { ...children.service, updated_by: userId },
            { transaction },
          )
        else
          await HrServicePolicyDetail.create(
            { ...children.service, ...stamp },
            { transaction },
          )
      }
    },

    findExistingIds: async (
      reference: TRequisitionLookupReference,
      ids,
      transaction,
    ) => {
      if (!ids.length) return []
      const rows = await (
        referenceModels[reference] as unknown as {
          findAll: (options: object) => Promise<{ id: number }[]>
        }
      ).findAll({
        where: { id: { [Op.in]: ids } },
        attributes: ['id'],
        raw: true,
        transaction,
      })
      return rows.map((r) => r.id)
    },

    countRequests: async (id, transaction) =>
      RequisitionRequest.count({ where: { policy_id: id }, transaction }),

    deactivate: async (id, userId, transaction) => {
      await HrPolicy.update(
        { is_active: 0, updated_by: userId },
        { where: { id }, transaction },
      )
    },

    delete: async (id, transaction) => {
      const where = { policy_id: id }
      await HrPolicyDesignation.destroy({ where, transaction })
      await HrPolicyDepartment.destroy({ where, transaction })
      await HrPolicyCurrency.destroy({ where, transaction })
      await HrPolicyMetadata.destroy({ where, transaction })
      await HrPolicyCustomField.destroy({ where, transaction })
      await HrExpensePolicyDetail.destroy({ where, transaction })
      await HrServicePolicyDetail.destroy({ where, transaction })
      await HrPolicy.destroy({ where: { id }, transaction })
    },

    lookups: async (transaction) => {
      // one after another: queries of one transaction share a single connection
      const paygrades = await Designation.findAll({
        where: { is_active: 1 },
        attributes: ['id', 'name'],
        order: [['name', 'ASC']],
        raw: true,
        transaction,
      })
      const departments = await Department.findAll({
        where: { is_active: 1 },
        attributes: ['id', 'name'],
        order: [['name', 'ASC']],
        raw: true,
        transaction,
      })
      const currencies = await Currency.findAll({
        attributes: ['id', 'currency_code', 'currency_name', 'symbol'],
        order: [['currency_code', 'ASC']],
        raw: true,
        transaction,
      })
      const workflows = await ApprovalWorkflow.findAll({
        where: { is_active: 1 },
        attributes: ['id', 'name'],
        order: [['name', 'ASC']],
        raw: true,
        transaction,
      })
      return { paygrades, departments, currencies, workflows }
    },

    listAvailable: async (
      policyType: TRequisitionPolicyType,
      audience,
      transaction,
    ) => {
      const paygradeId = Number(audience.designation_id) || 0
      const departmentId = Number(audience.department_id) || 0
      const categories = audience.employment_status
        ? ['both', audience.employment_status]
        : ['both', 'confirmed', 'unconfirmed']
      return HrPolicy.findAll({
        where: {
          policy_type: policyType,
          is_active: 1,
          employee_category: { [Op.in]: categories },
          [Op.and]: [{ [Op.or]: [{ organization_id: null }, ...(audience.organization_id ? [{ organization_id: audience.organization_id }] : [])] }],
          [Op.or]: [
            { is_visible_to_all: 1 },
            {
              [Op.and]: [
                literal(
                  `(HrPolicy.apply_all_paygrades = 1 or exists (select 1 from hr_policy_designations pp where pp.policy_id = HrPolicy.id and pp.designation_id = ${paygradeId}))`,
                ),
                literal(
                  `(HrPolicy.apply_all_departments = 1 or exists (select 1 from hr_policy_departments pd where pd.policy_id = HrPolicy.id and pd.department_id = ${departmentId}))`,
                ),
              ],
            },
          ],
        },
        include: detailIncludes,
        order: [['title', 'ASC']],
        transaction,
      })
    },
  }
