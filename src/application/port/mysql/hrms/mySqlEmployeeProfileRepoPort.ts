import { Includeable } from 'sequelize'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'

export type mySqlEmployeeProfileRepoPort<T> = {
  /** Employee row (salary columns excluded) with optional associations */
  getEmployee: (id: number, transaction: T, include?: Includeable[]) => Promise<Employee | null>
  updateEmployee: (id: number, data: Record<string, unknown>, transaction: T) => Promise<void>
  getState: (id: number, transaction: T) => Promise<MState | null>
  getBankDetails: (employeeId: number, transaction: T) => Promise<EmployeeBankDetails[]>
}
