import { FindAndCountOptions } from 'sequelize'
import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsAdminAccessBody,
  PutApiV1HrmsAdminAccessIdBody,
} from '@/domain/types/models/api.schemas'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'

export type mySqlAssignAdminHrmsAccessRepoPort<T> = {
  create: (input: PostApiV1HrmsAdminAccessBody, transaction: T) => Promise<AssignAdminHrmsAccess>
  edit: (id: number, input: PutApiV1HrmsAdminAccessIdBody, transaction: T) => Promise<void>
  list: (options: FindAndCountOptions) => Promise<{ rows: AssignAdminHrmsAccess[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<AssignAdminHrmsAccess | null>
  findByEmployeeAndRole: (
    employeeId: number,
    rolesId: number,
    transaction: T,
    excludeId?: number,
    organizationId?: number | null,
  ) => Promise<AssignAdminHrmsAccess | null>
  listByEmployee: (
    employeeId: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<AssignAdminHrmsAccess[]>
  countByRole: (rolesId: number, transaction: T) => Promise<number>
  /** every assignment with its employee, role and company (System Control admin list) */
  listAllWithDetails: (transaction: T) => Promise<AssignAdminHrmsAccess[]>
  /** replaces all assignments of one employee */
  replaceForEmployee: (
    employeeId: number,
    rows: { organization_id: number; roles_id: number }[],
    actorId: number | undefined,
    transaction: T,
  ) => Promise<void>
  deleteByEmployee: (employeeId: number, transaction: T) => Promise<number>
  delete: (id: number, transaction: T) => Promise<number>
}
