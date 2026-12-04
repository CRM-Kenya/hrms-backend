import { WhereOptions } from 'sequelize'
import { HrAuditLog } from '@/infrastructure/orm/sqlize/models/HrAuditLog'

export type TAuditLogFind = { where: WhereOptions; offset: number; limit: number }

export type mySqlAuditLogRepoPort<T> = {
  list: (
    options: TAuditLogFind,
    transaction: T,
    /** Employee ids whose name or code matches the search (null = no search) */
  ) => Promise<{ rows: HrAuditLog[]; count: number }>
  /** Employees matching a name / code search */
  findEmployeeIds: (search: string, transaction: T) => Promise<number[]>
  distinctActions: (transaction: T) => Promise<{ module: string; action: string }[]>
}
