import { HrDocumentTypeSetting } from '@/infrastructure/orm/sqlize/models/HrDocumentTypeSetting'

export type TDocumentTypeSettingInput = {
  description?: string | null
  copies_required?: number
  accepted_formats?: string | null
  expires?: number
  template_path?: string | null
}

export type mySqlDocumentTypeSettingRepoPort<T> = {
  findByTypeIds: (typeIds: number[], transaction: T) => Promise<HrDocumentTypeSetting[]>
  /** Inserts or updates the settings of one document type */
  upsert: (typeId: number, input: TDocumentTypeSettingInput, userId: number | undefined, transaction: T) => Promise<void>
  deleteByType: (typeId: number, transaction: T) => Promise<void>
}
