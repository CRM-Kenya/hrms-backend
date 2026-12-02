import { FindAndCountOptions } from 'sequelize'
import {
  PostApiV1HrmsEmployeeDocumentTypesBody,
  PutApiV1HrmsEmployeeDocumentTypesIdBody,
} from '@/domain/types/models/api.schemas'
import { MEmployeeDocumentType } from '@/infrastructure/orm/sqlize/models/MEmployeeDocumentType'

export type mySqlEmployeeDocumentTypeRepoPort<T> = {
  create: (input: PostApiV1HrmsEmployeeDocumentTypesBody, transaction: T) => Promise<MEmployeeDocumentType>
  edit: (id: number, input: PutApiV1HrmsEmployeeDocumentTypesIdBody, transaction: T) => Promise<void>
  list: (options: FindAndCountOptions) => Promise<{ rows: MEmployeeDocumentType[]; count: number }>
  getSingle: (id: number, transaction: T) => Promise<MEmployeeDocumentType | null>
  findByNameOrCode: (
    name: string | undefined,
    code: string | undefined,
    transaction: T,
    excludeId?: number,
  ) => Promise<MEmployeeDocumentType | null>
  listActive: (category: string | undefined, transaction: T) => Promise<MEmployeeDocumentType[]>
  listActiveMandatory: (transaction: T) => Promise<MEmployeeDocumentType[]>
  countUsage: (id: number, transaction: T) => Promise<number>
  delete: (id: number, transaction: T) => Promise<number>
}
