import { col, fn, Op, Transaction, where } from 'sequelize'
import { mySqlExitSetupRepoPort } from '@/application/port/mysql/hrms/mySqlExitSetupRepoPort'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import { HrExitBenefit } from '@/infrastructure/orm/sqlize/models/HrExitBenefit'
import { HrLetterTemplate } from '@/infrastructure/orm/sqlize/models/HrLetterTemplate'
import { HrModuleSetting } from '@/infrastructure/orm/sqlize/models/HrModuleSetting'
import { HrNotificationSetting } from '@/infrastructure/orm/sqlize/models/HrNotificationSetting'
import { MEmployeeGroup } from '@/infrastructure/orm/sqlize/models/MEmployeeGroup'
import { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Survey } from '@/infrastructure/orm/sqlize/models/Survey'
import { Template } from '@/infrastructure/orm/sqlize/models/Template'

const sameName = (name: string) => where(fn('LOWER', col('name')), name.trim().toLowerCase())

const activityInclude = [
  { model: ExitActivityExitMode, as: 'exit_activity_exit_modes', include: [{ model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] }] },
  { model: ExitActivityDependency, as: 'exit_activity_dependencies_by_exit_activity' },
]

export const MySqlExitSetupRepository: mySqlExitSetupRepoPort<Transaction> = {
  findSetupOptions: async (transaction) => {
    const attributes = ['id', 'name']
    const order: [string, string][] = [['name', 'ASC']]
    const [modes, adminRoles, employeeGroups, workflows, designations, surveys, templates] = await Promise.all([
      MSeparationMaster.findAll({ where: { is_active: 1 }, attributes, order: [['id', 'ASC']], transaction }),
      MHrmsRoles.findAll({ where: { is_active: 1 }, attributes, order, transaction }),
      MEmployeeGroup.findAll({ where: { is_active: 1 }, attributes, order, transaction }),
      ApprovalWorkflow.findAll({ where: { is_active: 1 }, attributes, order, transaction }),
      Designation.findAll({ attributes, order, transaction }),
      Survey.findAll({ attributes: ['id', 'title'], order: [['title', 'ASC']], transaction }),
      HrLetterTemplate.findAll({
        where: { letter_type: 'certificate_of_service', is_active: 1 },
        attributes: ['id', 'template_id'],
        include: [{ model: Template, as: 'template', attributes }],
        transaction,
      }),
    ])
    return { modes, adminRoles, employeeGroups, workflows, designations, surveys, templates }
  },

  findModuleIdByCode: async (code, transaction) => {
    const module = await Module.findOne({ where: { code }, attributes: ['id'], transaction })
    return module ? module.id : null
  },

  listExitModes: (transaction) => MSeparationMaster.findAll({ attributes: ['id', 'name', 'is_active'], order: [['id', 'ASC']], transaction }),

  findExitModeByName: (name, exceptId, transaction) =>
    MSeparationMaster.findOne({ where: { [Op.and]: [sameName(name), ...(exceptId ? [{ id: { [Op.ne]: exceptId } }] : [])] }, transaction }),

  createExitMode: (data, transaction) => MSeparationMaster.create(data as never, { transaction }),

  findExitMode: (id, transaction) => MSeparationMaster.findByPk(id, { transaction }),

  setExitModeSelection: async (activeIds, transaction) => {
    await MSeparationMaster.update({ is_active: 1 }, { where: { id: { [Op.in]: activeIds } }, transaction })
    await MSeparationMaster.update({ is_active: 0 }, { where: { id: { [Op.notIn]: activeIds } }, transaction })
  },

  listExitReasons: (page, transaction) =>
    MExitReason.findAndCountAll({
      where: { is_active: 1, ...(page.search ? { name: { [Op.like]: `%${page.search}%` } } : {}) },
      attributes: ['id', 'name'],
      order: [['id', 'ASC']],
      offset: page.offset,
      limit: page.limit,
      transaction,
    }),

  findExitReason: (id, transaction) => MExitReason.findByPk(id, { transaction }),

  findExitReasonByName: (name, organizationId, exceptId, transaction) =>
    MExitReason.findOne({ where: { [Op.and]: [sameName(name), { organization_id: organizationId }, ...(exceptId ? [{ id: { [Op.ne]: exceptId } }] : [])] }, transaction }),

  createExitReason: (data, transaction) => MExitReason.create(data as never, { transaction }),

  deactivateExitReasons: async (ids, actorId, transaction) => {
    const [deleted] = await MExitReason.update({ is_active: 0, updated_by: actorId }, { where: { id: { [Op.in]: ids } }, transaction })
    return deleted
  },

  listExitBenefits: (category, page, transaction) =>
    HrExitBenefit.findAndCountAll({
      where: { is_active: 1, category, ...(page.search ? { title: { [Op.like]: `%${page.search}%` } } : {}) },
      order: [['id', 'DESC']],
      offset: page.offset,
      limit: page.limit,
      transaction,
    }),

  createExitBenefit: (data, transaction) => HrExitBenefit.create(data as never, { transaction }),

  findExitBenefit: (id, transaction) => HrExitBenefit.findByPk(id, { transaction }),

  deactivateExitBenefit: async (id, actorId, transaction) => {
    const [deleted] = await HrExitBenefit.update({ is_active: 0, updated_by: actorId }, { where: { id, is_active: 1 }, transaction })
    return deleted
  },

  findActivityIdsOfExitMode: async (exitModeId, transaction) => {
    const links = await ExitActivityExitMode.findAll({ where: { exit_mode_id: exitModeId }, transaction })
    return links.map((l) => l.exit_activity_id)
  },

  listActivities: (filter, page, transaction) => {
    const and: Record<string, unknown>[] = []
    if (filter.search) and.push({ title: { [Op.like]: `%${filter.search}%` } })
    if (filter.activityType) and.push({ activity_type: filter.activityType })
    if (filter.activityIds) and.push({ id: { [Op.in]: filter.activityIds } })
    return ExitActivity.findAndCountAll({
      where: { [Op.and]: [{ is_active: 1 }, ...and] },
      include: activityInclude,
      order: [['id', 'ASC']],
      distinct: true,
      offset: page.offset,
      limit: page.limit,
      transaction,
    })
  },

  findActivity: (id, transaction) => ExitActivity.findOne({ where: { id, is_active: 1 }, include: activityInclude, transaction }),

  findAllActivityLinks: (transaction) => ExitActivityDependency.findAll({ raw: true, transaction }),

  createActivity: (data, transaction) => ExitActivity.create(data as never, { transaction }),

  updateActivity: async (id, data, transaction) => {
    await ExitActivity.update(data as never, { where: { id }, transaction })
  },

  replaceActivityExitModes: async (activityId, exitModeIds, transaction) => {
    await ExitActivityExitMode.destroy({ where: { exit_activity_id: activityId }, transaction })
    await ExitActivityExitMode.bulkCreate(exitModeIds.map((exit_mode_id) => ({ exit_activity_id: activityId, exit_mode_id })), { transaction })
  },

  replaceActivityDependencies: async (activityId, dependencyIds, transaction) => {
    await ExitActivityDependency.destroy({ where: { exit_activity_id: activityId }, transaction })
    await ExitActivityDependency.bulkCreate(dependencyIds.map((depends_on_activity_id) => ({ exit_activity_id: activityId, depends_on_activity_id })), { transaction })
  },

  countActivitiesDependingOn: (activityId, transaction) => ExitActivityDependency.count({ where: { depends_on_activity_id: activityId }, transaction }),

  listModuleSettings: (moduleId, transaction) => HrModuleSetting.findAll({ where: { module_id: moduleId }, transaction }),

  findModuleSetting: (moduleId, settingKey, transaction) => HrModuleSetting.findOne({ where: { module_id: moduleId, setting_key: settingKey }, transaction }),

  createModuleSetting: (data, transaction) => HrModuleSetting.create(data as never, { transaction }),

  listNotificationSettings: (moduleId, transaction) => HrNotificationSetting.findAll({ where: { module_id: moduleId, policy_id: null }, transaction }),

  findNotificationSetting: (moduleId, eventKey, transaction) =>
    HrNotificationSetting.findOne({ where: { module_id: moduleId, event_key: eventKey, policy_id: null }, transaction }),

  createNotificationSetting: (data, transaction) => HrNotificationSetting.create(data as never, { transaction }),
}
