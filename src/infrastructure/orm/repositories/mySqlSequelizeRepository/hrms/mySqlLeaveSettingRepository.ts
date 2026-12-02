import { Transaction } from 'sequelize'
import { mySqlLeaveSettingRepoPort } from '@/application/port/mysql/hrms/mySqlLeaveSettingRepoPort'
import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'

export const MySqlLeaveSettingRepository: mySqlLeaveSettingRepoPort<Transaction> = {
  findModuleIdByCode: async (code: string, transaction: Transaction) => {
    const module = await Module.findOne({ where: { code }, attributes: ['id'], transaction })
    return module?.id ?? null
  },

  listSettings: async (moduleId: number, transaction: Transaction) => {
    return HrModuleSetting.findAll({ where: { module_id: moduleId }, transaction })
  },

  upsertSetting: async (moduleId: number, input, userId: number | undefined, transaction: Transaction) => {
    const existing = await HrModuleSetting.findOne({ where: { module_id: moduleId, setting_key: input.setting_key }, transaction })
    if (existing) {
      await existing.update({ ...input, updated_by: userId }, { transaction })
    } else {
      await HrModuleSetting.create({ ...input, module_id: moduleId, created_by: userId }, { transaction })
    }
  },

  isWorkflowActive: async (id: number, transaction: Transaction) => {
    return (await ApprovalWorkflow.count({ where: { id, is_active: 1 }, transaction })) > 0
  },
}
