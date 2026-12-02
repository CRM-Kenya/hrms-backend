import { FindAndCountOptions } from 'sequelize'
import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsRolesBody,
  PutApiV1HrmsRolesIdBody,
} from '@/domain/types/models/api.schemas'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'

export type mySqlHrmsRoleRepoPort<T> = {
  create: (input: PostApiV1HrmsRolesBody, transaction: T) => Promise<MHrmsRoles>
  edit: (id: number, input: PutApiV1HrmsRolesIdBody, transaction: T) => Promise<void>
  list: (options: FindAndCountOptions) => Promise<{ rows: MHrmsRoles[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<MHrmsRoles | null>
  findByName: (name: string, transaction: T, excludeId?: number) => Promise<MHrmsRoles | null>
  listActive: (transaction: T) => Promise<MHrmsRoles[]>
  delete: (id: number, transaction: T) => Promise<number>
}
