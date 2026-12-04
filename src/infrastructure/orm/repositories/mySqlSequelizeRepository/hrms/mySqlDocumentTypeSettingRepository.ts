import { Transaction } from 'sequelize'
import {
  mySqlDocumentTypeSettingRepoPort,
  TDocumentTypeSettingInput,
} from '@/application/port/mysql/hrms/mySqlDocumentTypeSettingRepoPort'
import { HrDocumentTypeSetting } from '@/infrastructure/orm/sqlize/models/HrDocumentTypeSetting'

export const MySqlDocumentTypeSettingRepository: mySqlDocumentTypeSettingRepoPort<Transaction> = {
  findByTypeIds: async (typeIds: number[], transaction: Transaction) =>
    typeIds.length ? HrDocumentTypeSetting.findAll({ where: { document_type_id: typeIds }, transaction }) : [],

  upsert: async (typeId: number, input: TDocumentTypeSettingInput, userId: number | undefined, transaction: Transaction) => {
    const existing = await HrDocumentTypeSetting.findOne({ where: { document_type_id: typeId }, transaction })
    if (existing) {
      await existing.update({ ...input, updated_by: userId }, { transaction })
      return
    }
    await HrDocumentTypeSetting.create({ ...input, document_type_id: typeId, created_by: userId }, { transaction })
  },

  deleteByType: async (typeId: number, transaction: Transaction) => {
    await HrDocumentTypeSetting.destroy({ where: { document_type_id: typeId }, transaction })
  },
}
