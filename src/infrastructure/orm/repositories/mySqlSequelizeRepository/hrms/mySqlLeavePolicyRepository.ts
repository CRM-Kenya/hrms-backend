import { FindAndCountOptions, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlLeavePolicyRepoPort } from '@/application/port/mysql/hrms/mySqlLeavePolicyRepoPort'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import { HrPolicyPaygrade } from '@/infrastructure/orm/sqlize/models/HrPolicyPaygrade'
import { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'
import { MPaygrade } from '@/infrastructure/orm/sqlize/models/MPaygrade'
import { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { ApprovalWorkflowStep } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflowStep'
import { ApprovalRequest } from '@/infrastructure/orm/sqlize/models/ApprovalRequest'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { LeaveRequest } from '@/infrastructure/orm/sqlize/models/LeaveRequest'
import { LeavePlan } from '@/infrastructure/orm/sqlize/models/LeavePlan'
import { EmployeeLeaveBalance } from '@/infrastructure/orm/sqlize/models/EmployeeLeaveBalance'
import { LeaveDayAdjustmentPolicy } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentPolicy'
import { LeaveDayAdjustmentEmployee } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentEmployee'

const NOTIFICATION_OWNER = 'hr_notification_settings'
const CODE_PREFIX = 'LP'

const leaveWhere = (extra: WhereOptions<HrPolicy> = {}): WhereOptions<HrPolicy> => ({ policy_type: 'leave', ...extra })

export const MySqlLeavePolicyRepository: mySqlLeavePolicyRepoPort<Transaction> = {
  list: async (options: FindAndCountOptions) => {
    return HrPolicy.findAndCountAll(options)
  },

  listActive: async (transaction: Transaction) => {
    return HrPolicy.findAll({
      where: leaveWhere({ is_active: 1 }),
      attributes: ['id', 'code', 'title', 'description'],
      include: [{ model: HrLeavePolicyDetail, as: 'leave_detail', attributes: ['leave_type_id'] }],
      order: [['title', 'ASC']],
      transaction,
    })
  },

  getSingle: async (id: number, transaction: Transaction) => {
    const policy = await HrPolicy.findOne({
      where: leaveWhere({ id }),
      include: [
        {
          model: HrLeavePolicyDetail,
          as: 'leave_detail',
          include: [
            { model: MLeaveRequestType, as: 'leave_type', attributes: ['id', 'name'] },
            { model: HrPolicy, as: 'dependent_policy', attributes: ['id', 'title'] },
          ],
        },
        {
          model: ApprovalWorkflow,
          as: 'approval_workflow',
          attributes: ['id', 'name', 'is_active'],
          include: [
            {
              model: ApprovalWorkflowStep,
              as: 'approval_workflow_steps',
              where: { is_active: 1 },
              required: false,
              attributes: ['id', 'step_order', 'approver_type', 'reporting_line_type', 'department_id', 'designation_id', 'job_role_id', 'employee_id', 'is_optional'],
              include: [
                { model: Department, as: 'department', attributes: ['id', 'name'] },
                { model: Designation, as: 'designation', attributes: ['id', 'name'] },
                { model: MJobRoles, as: 'job_role', attributes: ['id', 'name'] },
                { model: Employee, as: 'employee', attributes: ['id', 'employee_name'] },
              ],
            },
          ],
        },
        {
          model: HrPolicyPaygrade,
          as: 'hr_policy_paygrades',
          separate: true,
          include: [
            {
              model: MPaygrade,
              as: 'paygrade',
              attributes: ['id', 'name', 'code', 'designation_id'],
              include: [{ model: Designation, as: 'designation', attributes: ['id', 'name'] }],
            },
          ],
        },
        { model: HrNotificationSetting, as: 'hr_notification_settings', separate: true, where: { is_active: 1 } },
      ],
      transaction,
    })
    if (!policy) return null
    const settingIds = (policy.hr_notification_settings ?? []).map((s) => s.id)
    const recipients = settingIds.length
      ? await HrAudienceTarget.findAll({
          where: { owner_type: NOTIFICATION_OWNER, purpose: 'recipient', owner_id: { [Op.in]: settingIds } },
          attributes: ['id', 'owner_id', 'target_type', 'target_id'],
          transaction,
        })
      : []
    for (const setting of policy.hr_notification_settings ?? []) {
      setting.setDataValue('recipients' as keyof HrNotificationSetting, recipients.filter((r) => r.owner_id === setting.id) as never)
    }
    return policy
  },

  listWithSettings: async (ids: number[] | null, transaction: Transaction, includeInactive = false) => {
    return HrPolicy.findAll({
      where: leaveWhere({
        ...(includeInactive ? {} : { is_active: 1 }),
        ...(ids ? { id: { [Op.in]: ids } } : {}),
      }),
      include: [
        { model: HrLeavePolicyDetail, as: 'leave_detail', required: true },
        { model: HrPolicyPaygrade, as: 'hr_policy_paygrades', separate: true },
      ],
      order: [['title', 'ASC']],
      transaction,
    })
  },

  findByTitle: async (title: string, transaction: Transaction, excludeId?: number) => {
    return HrPolicy.findOne({ where: leaveWhere({ title, ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}) }), transaction })
  },

  findByTitles: async (titles: string[], transaction: Transaction) => {
    if (!titles.length) return []
    return HrPolicy.findAll({ where: leaveWhere({ title: { [Op.in]: titles } }), attributes: ['id', 'title', 'is_active'], transaction })
  },

  nextCode: async (transaction: Transaction) => {
    const latest = await HrPolicy.findOne({
      where: { code: { [Op.like]: `${CODE_PREFIX}%` } },
      order: [['code', 'DESC']],
      attributes: ['code'],
      transaction,
    })
    const next = (parseInt((latest?.code ?? '').replace(CODE_PREFIX, ''), 10) || 0) + 1
    return `${CODE_PREFIX}${String(next).padStart(5, '0')}`
  },

  create: async (input, transaction: Transaction) => {
    return HrPolicy.create({ ...input, policy_type: 'leave' }, { transaction })
  },

  update: async (id: number, input, transaction: Transaction) => {
    await HrPolicy.update(input, { where: { id }, transaction })
  },

  saveDetail: async (policyId: number, input, userId: number | undefined, transaction: Transaction) => {
    const existing = await HrLeavePolicyDetail.findOne({ where: { policy_id: policyId }, transaction })
    if (existing) {
      await existing.update({ ...input, updated_by: userId }, { transaction })
    } else {
      await HrLeavePolicyDetail.create({ ...input, policy_id: policyId, created_by: userId }, { transaction })
    }
  },

  savePaygrades: async (policyId: number, paygrades, userId: number | undefined, transaction: Transaction) => {
    await HrPolicyPaygrade.destroy({ where: { policy_id: policyId }, transaction })
    if (!paygrades.length) return
    await HrPolicyPaygrade.bulkCreate(
      paygrades.map((p) => ({ ...p, policy_id: policyId, created_by: userId })),
      { transaction },
    )
  },

  saveNotifications: async (policyId: number, moduleId: number, notifications, userId: number | undefined, transaction: Transaction) => {
    const existing = await HrNotificationSetting.findAll({ where: { policy_id: policyId }, attributes: ['id'], transaction })
    if (existing.length) {
      const ids = existing.map((s) => s.id)
      await HrAudienceTarget.destroy({ where: { owner_type: NOTIFICATION_OWNER, owner_id: { [Op.in]: ids } }, transaction })
      await HrNotificationSetting.destroy({ where: { id: { [Op.in]: ids } }, transaction })
    }
    for (const { recipients, ...notification } of notifications) {
      const setting = await HrNotificationSetting.create(
        { ...notification, module_id: moduleId, policy_id: policyId, is_active: 1, created_by: userId },
        { transaction },
      )
      await HrAudienceTarget.bulkCreate(
        recipients.map((r) => ({
          owner_type: NOTIFICATION_OWNER,
          owner_id: setting.id,
          purpose: 'recipient',
          target_type: r.target_type,
          target_id: r.target_id ?? null,
          created_by: userId,
        })),
        { transaction },
      )
    }
  },

  findModuleIdByCode: async (code: string, transaction: Transaction) => {
    const module = await Module.findOne({ where: { code }, attributes: ['id'], transaction })
    return module?.id ?? null
  },

  getLeaveType: async (id: number, transaction: Transaction) => {
    return MLeaveRequestType.findByPk(id, { transaction })
  },

  findLeaveTypeByName: async (name: string, transaction: Transaction) => {
    return MLeaveRequestType.findOne({ where: { name }, transaction })
  },

  createLeaveType: async (name: string, transaction: Transaction) => {
    return MLeaveRequestType.create({ name, is_active: 1 }, { transaction })
  },

  updateLeaveType: async (id: number, input, transaction: Transaction) => {
    await MLeaveRequestType.update(input, { where: { id }, transaction })
  },

  findPolicyByLeaveType: async (leaveTypeId: number, transaction: Transaction, excludePolicyId?: number) => {
    return HrLeavePolicyDetail.findOne({
      where: { leave_type_id: leaveTypeId, ...(excludePolicyId ? { policy_id: { [Op.ne]: excludePolicyId } } : {}) },
      transaction,
    })
  },

  getActiveWorkflow: async (id: number, transaction: Transaction) => {
    return ApprovalWorkflow.findOne({ where: { id, is_active: 1 }, attributes: ['id', 'name'], transaction })
  },

  findWorkflowsByNames: async (names: string[], transaction: Transaction) => {
    if (!names.length) return []
    return ApprovalWorkflow.findAll({ where: { name: { [Op.in]: names }, is_active: 1 }, attributes: ['id', 'name'], transaction })
  },

  findExistingPaygradeIds: async (ids: number[], transaction: Transaction) => {
    if (!ids.length) return []
    const rows = await MPaygrade.findAll({ where: { id: { [Op.in]: ids } }, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },

  findPaygradesByCodes: async (codes: string[], transaction: Transaction) => {
    if (!codes.length) return []
    return MPaygrade.findAll({ where: { code: { [Op.in]: codes } }, attributes: ['id', 'code'], transaction })
  },

  listPaygrades: async (options: FindAndCountOptions) => {
    return MPaygrade.findAndCountAll(options)
  },

  countUsages: async (id: number, transaction: Transaction) => {
    // counted one after another: queries of one transaction share a single connection
    return {
      requests: await LeaveRequest.count({ where: { policy_id: id }, transaction }),
      balances: await EmployeeLeaveBalance.count({ where: { policy_id: id }, transaction }),
      plans: await LeavePlan.count({ where: { policy_id: id }, transaction }),
      adjustments:
        (await LeaveDayAdjustmentPolicy.count({ where: { policy_id: id }, transaction })) +
        (await LeaveDayAdjustmentEmployee.count({ where: { policy_id: id }, transaction })),
      approvals: await ApprovalRequest.count({ where: { policy_id: id }, transaction }),
      dependents: await HrLeavePolicyDetail.count({ where: { dependent_policy_id: id }, transaction }),
    }
  },

  delete: async (id: number, transaction: Transaction) => {
    const settings = await HrNotificationSetting.findAll({ where: { policy_id: id }, attributes: ['id'], transaction })
    if (settings.length) {
      await HrAudienceTarget.destroy({
        where: { owner_type: NOTIFICATION_OWNER, owner_id: { [Op.in]: settings.map((s) => s.id) } },
        transaction,
      })
      await HrNotificationSetting.destroy({ where: { policy_id: id }, transaction })
    }
    await HrPolicyPaygrade.destroy({ where: { policy_id: id }, transaction })
    await HrLeavePolicyDetail.destroy({ where: { policy_id: id }, transaction })
    await HrPolicy.destroy({ where: { id }, transaction })
  },
}
