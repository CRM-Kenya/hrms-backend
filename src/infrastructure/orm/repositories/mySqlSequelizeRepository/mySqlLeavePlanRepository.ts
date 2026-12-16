import { FindAndCountOptions, Op, Transaction } from 'sequelize'
import {
  PostApiV1LeavePlansBody,
  PostApiV1LeavePlansBodyApproverItem,
  PutApiV1LeavePlansIdBody,
} from '@/domain/types/models/api.schemas'
import { mySqlLeavePlanRepoPort } from '@/application/port/mysql/mySqlLeavePlanRepoPort'
import { LeavePlan } from '../../sqlize/models/LeavePlan'
import { sequelize } from '../../sqlize'
import { MLeaveStatus } from '../../sqlize/models/MLeaveStatus'
import { formatDateRange } from '@/application/utils/common/date'
import { LeavePlanApprover } from '../../sqlize/models/LeavePlanApprover'
import { Employee } from '../../sqlize/models/Employee'
import { HrPolicy } from '../../sqlize/models/HrPolicy'
import { HrLeavePolicyDetail } from '../../sqlize/models/HrLeavePolicyDetail'
import { HrPolicyDesignation } from '../../sqlize/models/HrPolicyDesignation'

const planInclude = () => [
  { model: Employee, as: 'requestedBy', attributes: ['id', 'code', 'employee_name', 'profile_image', 'emp_department_id', 'emp_direct_supervisor_name_id'] },
  {
    model: HrPolicy,
    as: 'policy',
    attributes: ['id', 'code', 'title', 'approval_workflow_id', 'is_splittable'],
    include: [
      { model: HrLeavePolicyDetail, as: 'leave_detail' },
      { model: HrPolicyDesignation, as: 'hr_policy_designations', separate: true },
    ],
  },
  { model: MLeaveStatus, as: 'leaveStatus', attributes: ['id', 'name'] },
]

export const mySqlLeavePlanRepository: mySqlLeavePlanRepoPort<Transaction> = {
  create: async (input: PostApiV1LeavePlansBody, transaction: Transaction) => {
    const leavePlan = await LeavePlan.create(
      {
        ...input,
      },
      { transaction },
    )
    return leavePlan.id
  },
  createQueryApprover: async (
    queryApprover: PostApiV1LeavePlansBodyApproverItem[],
    queryID: number,
    transaction: Transaction,
  ) => {
    for (const queries of queryApprover) {
      await LeavePlanApprover.create(
        {
          ...queries,
          query_id: queryID,
        },
        {
          transaction,
        },
      )
    }
  },
  updateQueryApprover: async (
    leavePlanID: number,
    transaction: Transaction,
  ) => {
    const approvers = await LeavePlanApprover.findAll({
      where: { query_id: leavePlanID },
      order: [['created_at', 'DESC']], // newest first
      transaction,
    })

    for (const approver of approvers) {
      await LeavePlanApprover.update(
        { is_active: 1, query_id: leavePlanID }, // ✅ only fields to update
        {
          where: { id: approver.id }, // ✅ update this record only
          transaction,
        },
      )
    }
  },

  edit: async (
    id: number,
    input: PutApiV1LeavePlansIdBody,
    transaction: Transaction,
  ) => {
    const leavePlan = await LeavePlan.findOne({ where: { id } })
    if (leavePlan)
      await LeavePlan.update({ ...input }, { where: { id }, transaction })
    else await LeavePlan.create({ ...input }, { transaction })
  },

  list: async (options: {}) => {
    const leavePlan = await LeavePlan.findAndCountAll(options)
    return leavePlan
  },
  getAll: async (transaction: Transaction) => {
    return LeavePlan.findAll({ transaction })
  },
  getSingle: async (id: number, include, transaction: Transaction) => {
    const leavePlan = await LeavePlan.findByPk(id, {
      include,
      transaction,
    })
    return leavePlan!
  },

  getStatusCounts: async (transaction, emp_id, start_date, end_date) => {
    const whereCondition = {
      ...(emp_id ? { emp_id } : {}),
      ...(start_date &&
        end_date && {
          created_at: {
            [Op.between]: Object.values(formatDateRange(start_date, end_date)),
          },
        }),
    }
    const statusWiseResults = await MLeaveStatus.findAll({
      attributes: [
        'id',
        'name',
        [sequelize.fn('COUNT', sequelize.col('status.id')), 'totalEntries'],
      ],
      include: [
        {
          model: LeavePlan,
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

  /* ---------------------------- B107 plan per policy and year ---------------------------- */
  getPlansByIds: async (ids: number[], transaction: Transaction) => {
    if (!ids.length) return []
    return LeavePlan.findAll({ where: { id: { [Op.in]: ids } }, include: planInclude(), transaction })
  },

  getPlan: async (id: number, transaction: Transaction) => {
    return LeavePlan.findByPk(id, { include: planInclude(), transaction })
  },

  nextCode: async (transaction: Transaction) => {
    // same numbering as the old leave plan code (last id + 1)
    const latest = await LeavePlan.findOne({ order: [['id', 'DESC']], attributes: ['id'], transaction })
    return ((latest?.id ?? 0) + 1).toString().padStart(5, '0')
  },

  createPolicyPlan: async (input, transaction: Transaction) => {
    return LeavePlan.create({ ...input }, { transaction })
  },

  updatePlan: async (id: number, input, transaction: Transaction) => {
    await LeavePlan.update({ ...input }, { where: { id }, transaction })
  },

  deletePlan: async (id: number, transaction: Transaction) => {
    await LeavePlanApprover.destroy({ where: { query_id: id }, transaction })
    await LeavePlan.destroy({ where: { id }, transaction })
  },

  listEmployeePlans: async (empId: number, policyId: number, year: number, transaction: Transaction) => {
    return LeavePlan.findAll({
      where: { emp_id: empId, policy_id: policyId, plan_year: year },
      include: [{ model: MLeaveStatus, as: 'leaveStatus', attributes: ['id', 'name'] }],
      order: [['from_date', 'ASC']],
      transaction,
    })
  },

  findOverlappingPlans: async (empId, fromDate, toDate, statusIds, transaction: Transaction, excludeId?: number) => {
    return LeavePlan.findAll({
      where: {
        emp_id: empId,
        status_id: { [Op.in]: statusIds },
        from_date: { [Op.lte]: toDate },
        to_date: { [Op.gte]: fromDate },
        ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
      },
      attributes: ['id', 'from_date', 'to_date'],
      transaction,
    })
  },

  listPlanHistory: async (options: FindAndCountOptions) => {
    return LeavePlan.findAndCountAll(options)
  },
}
