import { Op, Transaction } from 'sequelize'
import { mySqlExitPolicyRepoPort } from '@/application/port/mysql/hrms/mySqlExitPolicyRepoPort'
import { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import { HrExitPolicyInitiator } from '@/infrastructure/orm/sqlize/models/HrExitPolicyInitiator'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrPolicyDesignation } from '@/infrastructure/orm/sqlize/models/HrPolicyDesignation'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'

export const MySqlExitPolicyRepository: mySqlExitPolicyRepoPort<Transaction> = {
  listPolicies: (filter, paging, transaction) =>
    HrPolicy.findAndCountAll({
      where: { policy_type: 'exit', is_active: 1, ...(filter.search ? { title: { [Op.like]: `%${filter.search}%` } } : {}) },
      include: [
        {
          model: HrExitPolicyDetail,
          as: 'hr_exit_policy_details',
          required: Boolean(filter.exitModeId),
          ...(filter.exitModeId ? { where: { exit_mode_id: filter.exitModeId } } : {}),
          include: [{ model: MSeparationMaster, as: 'exit_mode', attributes: ['id', 'name'] }],
        },
      ],
      order: [['id', 'ASC']],
      offset: (paging.page - 1) * paging.pageSize,
      limit: paging.pageSize,
      distinct: true,
      transaction,
    }),

  findPolicy: (id, transaction) =>
    HrPolicy.findOne({
      where: { id, policy_type: 'exit', is_active: 1 },
      include: [
        { model: HrExitPolicyDetail, as: 'hr_exit_policy_details' },
        { model: HrExitPolicyInitiator, as: 'hr_exit_policy_initiators' },
        { model: HrPolicyDesignation, as: 'hr_policy_designations' },
      ],
      transaction,
    }),

  findDetailsOfMode: (exitModeId, exceptPolicyId, transaction) =>
    HrExitPolicyDetail.findAll({
      where: { exit_mode_id: exitModeId },
      include: [
        {
          model: HrPolicy,
          as: 'policy',
          where: { policy_type: 'exit', is_active: 1, ...(exceptPolicyId ? { id: { [Op.ne]: exceptPolicyId } } : {}) },
          include: [{ model: HrPolicyDesignation, as: 'hr_policy_designations' }],
        },
      ],
      transaction,
    }),

  exitModeExists: async (id, transaction) => Boolean(await MSeparationMaster.findByPk(id, { transaction })),

  createPolicy: (data, transaction) => HrPolicy.create(data as never, { transaction }),

  updatePolicy: async (id, data, transaction) => {
    await HrPolicy.update(data as never, { where: { id }, transaction })
  },

  findDetail: (policyId, transaction) => HrExitPolicyDetail.findOne({ where: { policy_id: policyId }, transaction }),

  createDetail: async (data, transaction) => {
    await HrExitPolicyDetail.create(data as never, { transaction })
  },

  updateDetail: async (detail, data, transaction) => {
    await detail.update(data, { transaction })
  },

  findInitiators: (policyId, transaction) => HrExitPolicyInitiator.findAll({ where: { policy_id: policyId }, transaction }),

  deleteInitiators: async (policyId, transaction) => {
    await HrExitPolicyInitiator.destroy({ where: { policy_id: policyId }, transaction })
  },

  createInitiator: (data, transaction) => HrExitPolicyInitiator.create(data as never, { transaction }),

  deletePayGroups: async (policyId, transaction) => {
    await HrPolicyDesignation.destroy({ where: { policy_id: policyId }, transaction })
  },

  createPayGroups: async (rows, transaction) => {
    await HrPolicyDesignation.bulkCreate(rows as never[], { transaction })
  },

  deactivatePolicy: async (policy, actorId, transaction) => {
    await policy.update({ is_active: 0, updated_by: actorId }, { transaction })
  },
}
