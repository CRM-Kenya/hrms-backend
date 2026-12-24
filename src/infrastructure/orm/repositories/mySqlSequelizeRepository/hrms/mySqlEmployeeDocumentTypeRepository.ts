import { FindAndCountOptions, Op, Transaction, WhereOptions } from 'sequelize'
import { mySqlEmployeeDocumentTypeRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeDocumentTypeRepoPort'
import {
  PostApiV1HrmsEmployeeDocumentTypesBody,
  PutApiV1HrmsEmployeeDocumentTypesIdBody,
} from '@/domain/types/models/api.schemas'
import { MEmployeeDocumentType } from '@/infrastructure/orm/sqlize/models/MEmployeeDocumentType'
import { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'

const ACTIVE_ATTRIBUTES = ['id', 'name', 'code', 'category', 'allow_multiple', 'is_mandatory']

export const MySqlEmployeeDocumentTypeRepository: mySqlEmployeeDocumentTypeRepoPort<Transaction> = {
  create: async (input: PostApiV1HrmsEmployeeDocumentTypesBody, transaction: Transaction) => {
    return MEmployeeDocumentType.create({ ...input }, { transaction })
  },

  edit: async (id: number, input: PutApiV1HrmsEmployeeDocumentTypesIdBody, transaction: Transaction) => {
    await MEmployeeDocumentType.update({ ...input }, { where: { id }, transaction })
  },

  list: async (options: FindAndCountOptions) => {
    return MEmployeeDocumentType.findAndCountAll(options)
  },

  getSingle: async (id: number, transaction: Transaction) => {
    return MEmployeeDocumentType.findByPk(id, { transaction })
  },

  findByNameOrCode: async (
    name: string | undefined,
    code: string | undefined,
    transaction: Transaction,
    excludeId?: number,
  ) => {
    const other: WhereOptions = excludeId ? { id: { [Op.ne]: excludeId } } : {}
    // a name only clashes inside the organizations the admin can see; a code is unique in the whole system
    const byName = name ? await MEmployeeDocumentType.findOne({ where: { ...other, name }, transaction }) : null
    if (byName) return byName
    return code ? MEmployeeDocumentType.findOne({ where: { ...other, code }, transaction, orgScopeOff: true } as never) : null
  },

  listActive: async (category: string | undefined, transaction: Transaction) => {
    return MEmployeeDocumentType.findAll({
      where: category ? { is_active: 1, category } : { is_active: 1 },
      attributes: ACTIVE_ATTRIBUTES,
      order: [['name', 'ASC']],
      transaction,
    })
  },

  listActiveMandatory: async (transaction: Transaction) => {
    return MEmployeeDocumentType.findAll({
      where: { is_active: 1, is_mandatory: 1 },
      attributes: ACTIVE_ATTRIBUTES,
      order: [['name', 'ASC']],
      transaction,
    })
  },

  countUsage: async (id: number, transaction: Transaction) => {
    return AssignEmployeeAttachment.count({ where: { document_type_id: id }, transaction })
  },

  delete: async (id: number, transaction: Transaction) => {
    return MEmployeeDocumentType.destroy({ where: { id }, transaction })
  },
}
