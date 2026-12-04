import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'

export type mySqlEmployeeCreateBulkRepoPort<T> = {
  /** Codes and emails that already belong to an employee (any status) */
  findExisting: (
    codes: string[],
    emails: string[],
    transaction: T,
  ) => Promise<Pick<Employee, 'code' | 'emp_comm_business_email'>[]>
  listJobRoles: (transaction: T) => Promise<MJobRoles[]>
  listDepartments: (transaction: T) => Promise<Department[]>
  listOffices: (transaction: T) => Promise<MOffices[]>
  createEmployee: (data: Record<string, unknown>, transaction: T) => Promise<void>
}
