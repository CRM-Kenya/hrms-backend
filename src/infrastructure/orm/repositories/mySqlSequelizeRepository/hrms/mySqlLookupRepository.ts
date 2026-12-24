import { Op, Transaction } from 'sequelize'
import { mySqlLookupRepoPort } from '@/application/port/mysql/hrms/mySqlLookupRepoPort'
import { MHrLookup } from '@/infrastructure/orm/sqlize/models/MHrLookup'

export const MySqlLookupRepository: mySqlLookupRepoPort<Transaction> = {
  listTypesOfAll: async (transaction) => (await MHrLookup.findAll({ attributes: ['lookup_type'], raw: true, transaction })).map((r) => r.lookup_type),
  list: (type, includeInactive, transaction) =>
    MHrLookup.findAll({ where: { lookup_type: type, ...(includeInactive ? {} : { is_active: 1 }) }, order: [['sort_order', 'ASC'], ['name', 'ASC']], transaction }),
  find: (id, transaction) => MHrLookup.findByPk(id, { transaction }),
  findByCode: (type, code, ignoreId, transaction) =>
    MHrLookup.findOne({ where: { lookup_type: type, code, ...(ignoreId ? { id: { [Op.ne]: ignoreId } } : {}) }, attributes: ['id'], transaction }),
  create: (data, transaction) => MHrLookup.create(data as never, { transaction }),
  update: (row, data, transaction) => row.update(data, { transaction }),
  destroy: (row, transaction) => row.destroy({ transaction }),
}
