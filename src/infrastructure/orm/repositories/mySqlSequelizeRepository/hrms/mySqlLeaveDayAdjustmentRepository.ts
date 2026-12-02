import { FindAndCountOptions, Op, Transaction, WhereOptions } from 'sequelize'
import {
  mySqlLeaveDayAdjustmentRepoPort,
  TLeaveAdjustmentWithTargets,
} from '@/application/port/mysql/hrms/mySqlLeaveDayAdjustmentRepoPort'
import { LeaveDayAdjustment } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustment'
import { LeaveDayAdjustmentPolicy } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentPolicy'
import { LeaveDayAdjustmentEmployee } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentEmployee'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'

const OWNER = 'leave_day_adjustments'

export const MySqlLeaveDayAdjustmentRepository: mySqlLeaveDayAdjustmentRepoPort<Transaction> = {
  create: async (input, transaction: Transaction) => {
    return LeaveDayAdjustment.create({ ...input, is_active: 1 }, { transaction })
  },

  update: async (id: number, input, transaction: Transaction) => {
    await LeaveDayAdjustment.update({ ...input }, { where: { id }, transaction })
  },

  getSingle: async (id: number, type, transaction: Transaction) => {
    const adjustment = await LeaveDayAdjustment.findOne({
      where: { id, adjustment_type: type, is_active: 1 },
      include: [
        {
          model: LeaveDayAdjustmentPolicy,
          as: 'leave_day_adjustment_policies',
          include: [{ model: HrPolicy, as: 'policy', attributes: ['id', 'title'] }],
        },
        {
          model: LeaveDayAdjustmentEmployee,
          as: 'leave_day_adjustment_employees',
          where: { is_active: 1 },
          required: false,
          include: [{ model: Employee, as: 'employee', attributes: ['id', 'code', 'employee_name'] }],
        },
      ],
      transaction,
    })
    if (!adjustment) return null
    const targets = await HrAudienceTarget.findAll({
      where: { owner_type: OWNER, owner_id: id, purpose: 'audience' },
      attributes: ['id', 'target_type', 'target_id'],
      transaction,
    })
    adjustment.setDataValue('targets' as keyof LeaveDayAdjustment, targets as never)
    return Object.assign(adjustment, { targets }) as TLeaveAdjustmentWithTargets
  },

  savePolicies: async (adjustmentId: number, policyIds: number[], transaction: Transaction) => {
    await LeaveDayAdjustmentPolicy.destroy({ where: { adjustment_id: adjustmentId }, transaction })
    await LeaveDayAdjustmentPolicy.bulkCreate(
      policyIds.map((policyId) => ({ adjustment_id: adjustmentId, policy_id: policyId })),
      { transaction },
    )
  },

  saveTargets: async (adjustmentId: number, targets, userId: number | undefined, transaction: Transaction) => {
    await HrAudienceTarget.destroy({ where: { owner_type: OWNER, owner_id: adjustmentId, purpose: 'audience' }, transaction })
    await HrAudienceTarget.bulkCreate(
      targets.map((t) => ({ owner_type: OWNER, owner_id: adjustmentId, purpose: 'audience', target_type: t.target_type, target_id: t.target_id, created_by: userId })),
      { transaction },
    )
  },

  replaceEmployees: async (adjustmentId: number, rows, userId: number | undefined, transaction: Transaction) => {
    const previous = await LeaveDayAdjustmentEmployee.findAll({ where: { adjustment_id: adjustmentId, is_active: 1 }, transaction })
    await LeaveDayAdjustmentEmployee.destroy({ where: { adjustment_id: adjustmentId }, transaction })
    if (rows.length) {
      await LeaveDayAdjustmentEmployee.bulkCreate(
        rows.map((r) => ({ ...r, adjustment_id: adjustmentId, is_active: 1, created_by: userId })),
        { transaction },
      )
    }
    return previous
  },

  deactivate: async (id: number, userId: number | undefined, transaction: Transaction) => {
    const rows = await LeaveDayAdjustmentEmployee.findAll({ where: { adjustment_id: id, is_active: 1 }, transaction })
    await LeaveDayAdjustmentEmployee.update({ is_active: 0 }, { where: { adjustment_id: id }, transaction })
    await LeaveDayAdjustment.update({ is_active: 0, updated_by: userId }, { where: { id }, transaction })
    return rows
  },

  findEmployeeRows: async (ids: number[], type, transaction: Transaction) => {
    if (!ids.length) return []
    return LeaveDayAdjustmentEmployee.findAll({
      where: { id: { [Op.in]: ids }, is_active: 1 },
      include: [{ model: LeaveDayAdjustment, as: 'adjustment', required: true, where: { adjustment_type: type, is_active: 1 } }],
      transaction,
    })
  },

  deactivateEmployeeRows: async (ids: number[], transaction: Transaction) => {
    if (!ids.length) return
    await LeaveDayAdjustmentEmployee.update({ is_active: 0 }, { where: { id: { [Op.in]: ids } }, transaction })
  },

  listEmployeeRows: async (options: FindAndCountOptions) => {
    return LeaveDayAdjustmentEmployee.findAndCountAll(options)
  },

  resolveEmployees: async (mode, departmentIds: number[], employeeIds: number[], transaction: Transaction) => {
    const where: WhereOptions<Employee> = { is_active: 1 }
    if (mode === 'department') Object.assign(where, { emp_department_id: { [Op.in]: departmentIds } })
    if (mode === 'employee') Object.assign(where, { id: { [Op.in]: employeeIds } })
    const rows = await Employee.findAll({ where, attributes: ['id'], raw: true, transaction })
    return rows.map((r) => r.id)
  },

  findModuleIdByCode: async (code: string, transaction: Transaction) => {
    const module = await Module.findOne({ where: { code }, attributes: ['id'], transaction })
    return module?.id ?? null
  },
}
