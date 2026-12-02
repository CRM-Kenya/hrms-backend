import { FindAndCountOptions, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlHrmsRoleRepoPort } from '@/application/port/mysql/hrms/mySqlHrmsRoleRepoPort'
import {
  PostApiV1HrmsRolesBody,
  PutApiV1HrmsRolesIdBody,
} from '@/domain/types/models/api.schemas'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'

export const MySqlHrmsRoleRepository: mySqlHrmsRoleRepoPort<Transaction> = {
  create: async (input: PostApiV1HrmsRolesBody, transaction: Transaction) => {
    return MHrmsRoles.create({ ...input }, { transaction })
  },

  edit: async (id: number, input: PutApiV1HrmsRolesIdBody, transaction: Transaction) => {
    await MHrmsRoles.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: FindAndCountOptions) => {
    return MHrmsRoles.findAndCountAll(options)
  },

  getSingle: async (id: number, include, transaction: Transaction) => {
    return MHrmsRoles.findByPk(id, { include, transaction })
  },

  findByName: async (name: string, transaction: Transaction, excludeId?: number) => {
    const where: WhereOptions<MHrmsRoles> = excludeId ? { name, id: { [Op.ne]: excludeId } } : { name }
    return MHrmsRoles.findOne({ where, transaction })
  },

  listActive: async (transaction: Transaction) => {
    return MHrmsRoles.findAll({
      where: { is_active: 1 },
      attributes: ['id', 'name', 'description'],
      order: [['name', 'ASC']],
      transaction,
    })
  },

  delete: async (id: number, transaction: Transaction) => {
    return MHrmsRoles.destroy({ where: { id }, transaction })
  },
}
