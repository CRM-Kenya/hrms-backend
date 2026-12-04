import { FindOptions } from 'sequelize'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export type TEmployeeDirectoryFind = Pick<
  FindOptions,
  'where' | 'offset' | 'limit'
>

export type mySqlEmployeeDirectoryRepoPort<T> = {
  /** Employees (salary and identity columns excluded) with department, designation (the pay grade) and office */
  list: (
    options: TEmployeeDirectoryFind,
    transaction: T,
  ) => Promise<{ rows: Employee[]; count: number }>
}
