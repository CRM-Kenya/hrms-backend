import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'

export type mySqlEmployeeBulkRepoPort<T> = {
  /** Employees (any status) matching the employee codes, with the columns the profile rules need */
  findByCodes: (codes: string[], transaction: T) => Promise<Employee[]>
  listCountries: (transaction: T) => Promise<MCountries[]>
  listStates: (transaction: T) => Promise<MState[]>
}
