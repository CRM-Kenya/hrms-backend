import { Includeable, WhereOptions } from 'sequelize'
import { EmployeeAddress } from '@/infrastructure/orm/sqlize/models/EmployeeAddress'
import { EmployeeEducation } from '@/infrastructure/orm/sqlize/models/EmployeeEducation'
import { EmployeeExperience } from '@/infrastructure/orm/sqlize/models/EmployeeExperience'
import { EmployeeCertification } from '@/infrastructure/orm/sqlize/models/EmployeeCertification'
import { Employee_Dependent_Details } from '@/infrastructure/orm/sqlize/models/Employee_Dependent_Details'

/**
 * Common port for the employee "tab" records that belong to one employee
 * (addresses, family, education, experience, certifications). Rows are soft deleted (is_active = 0).
 */
export type mySqlEmployeeRecordRepoPort<T, M> = {
  listByEmployee: (
    employeeId: number,
    where: WhereOptions,
    transaction: T,
    include?: Includeable[],
  ) => Promise<M[]>
  getSingle: (employeeId: number, id: number, transaction: T, include?: Includeable[]) => Promise<M | null>
  create: (data: Record<string, unknown>, transaction: T) => Promise<M>
  edit: (employeeId: number, id: number, data: Record<string, unknown>, transaction: T) => Promise<void>
  softDelete: (employeeId: number, id: number, updatedBy: number | undefined, transaction: T) => Promise<void>
  /** Only used by addresses: clear the primary flag on the employee's other addresses */
  clearPrimary?: (employeeId: number, exceptId: number, transaction: T) => Promise<void>
}

export type mySqlEmployeeAddressRepoPort<T> = mySqlEmployeeRecordRepoPort<T, EmployeeAddress> & {
  clearPrimary: (employeeId: number, exceptId: number, transaction: T) => Promise<void>
}
export type mySqlEmployeeFamilyRepoPort<T> = mySqlEmployeeRecordRepoPort<T, Employee_Dependent_Details>
export type mySqlEmployeeEducationRepoPort<T> = mySqlEmployeeRecordRepoPort<T, EmployeeEducation>
export type mySqlEmployeeExperienceRepoPort<T> = mySqlEmployeeRecordRepoPort<T, EmployeeExperience>
export type mySqlEmployeeCertificationRepoPort<T> = mySqlEmployeeRecordRepoPort<T, EmployeeCertification>
