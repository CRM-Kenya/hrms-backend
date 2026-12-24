import { Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlContractTypeRepoPort, TContractTypeInput } from '@/application/port/mysql/hrms/mySqlContractTypeRepoPort'
import { HrContractType } from '@/infrastructure/orm/sqlize/models/HrContractType'
import { HrExpiryReminder } from '@/infrastructure/orm/sqlize/models/HrExpiryReminder'
import { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'

export const MySqlContractTypeRepository: mySqlContractTypeRepoPort<Transaction> = {
  list: async (query, transaction) => {
    const where: WhereOptions[] = []
    if (query.search) where.push({ title: { [Op.like]: `%${query.search}%` } })
    if (query.isActive !== undefined) where.push({ is_active: query.isActive })
    return HrContractType.findAll({ where: { [Op.and]: where }, order: [['id', 'ASC']], transaction })
  },

  getSingle: async (id, transaction) => HrContractType.findByPk(id, { transaction }),

  findByTitle: async (title, transaction, excludeId, organizationId) =>
    HrContractType.findOne({
      where: { title, organization_id: organizationId ?? null, ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}) },
      transaction,
    }),

  create: async (input: TContractTypeInput, userId, transaction) =>
    HrContractType.create({ ...input, created_by: userId }, { transaction }),

  edit: async (id, input: TContractTypeInput, userId, transaction) => {
    await HrContractType.update({ ...input, updated_by: userId }, { where: { id }, transaction })
  },

  delete: async (id, transaction) => {
    await HrContractType.destroy({ where: { id }, transaction })
  },

  countContracts: async (title, transaction) => EmployeeContract.count({ where: { contract_type: title }, transaction }),

  countReminders: async (id, transaction) => HrExpiryReminder.count({ where: { contract_type_id: id }, transaction }),
}
