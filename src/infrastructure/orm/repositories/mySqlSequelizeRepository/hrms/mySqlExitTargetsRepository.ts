import { Op, Transaction } from 'sequelize'
import { mySqlExitTargetsRepoPort } from '@/application/port/mysql/hrms/mySqlExitTargetsRepoPort'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'

export const MySqlExitTargetsRepository: mySqlExitTargetsRepoPort<Transaction> = {
  findTargetsOfOwner: (ownerType, ownerId, transaction) => HrAudienceTarget.findAll({ where: { owner_type: ownerType, owner_id: ownerId }, transaction }),

  findTargetsOfOwners: (ownerType, ownerIds, transaction) =>
    ownerIds.length ? HrAudienceTarget.findAll({ where: { owner_type: ownerType, owner_id: { [Op.in]: ownerIds } }, transaction }) : Promise.resolve([]),

  deleteTargetsOfPurposes: async (ownerType, ownerId, purposes, transaction) => {
    await HrAudienceTarget.destroy({ where: { owner_type: ownerType, owner_id: ownerId, purpose: { [Op.in]: purposes } }, transaction })
  },

  deleteTargetsOfOwners: (ownerType, ownerIds, transaction) => HrAudienceTarget.destroy({ where: { owner_type: ownerType, owner_id: { [Op.in]: ownerIds } }, transaction }),

  createTargets: async (rows, transaction) => {
    await HrAudienceTarget.bulkCreate(rows as never[], { transaction })
  },
}
