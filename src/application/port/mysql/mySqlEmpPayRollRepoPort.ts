import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpPayrollIdBody,
  PostApiV1EmpPayrollBody,
  PostApiV1EmpPayrollBodyDeductionsItem,
  PutApiV1EmpPayrollBulkEditBody,
} from '@/domain/types/models/api.schemas'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export type MySqlEmpPayRollRepoPort<T> = {
  createMany: (
    inputs: (PostApiV1EmpPayrollBodyDeductionsItem & { created_by?: number })[],
    transaction: T,
  ) => Promise<void>
  create: (
    input: PostApiV1EmpPayrollBodyDeductionsItem & { created_by?: number },
    transaction: T,
  ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpPayrollIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpPayRoll[]; count: number }>
  getSinglePayRolls: (
    id: number,
    //include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpPayRoll>
  bulkUpdateStatus: (
    input: PutApiV1EmpPayrollBulkEditBody,
    transaction: T,
  ) => Promise<void>

  getAll: (
    startDate: string,
    endDate: string,
    transaction: T,
    isActive?: number | null,
  ) => Promise<Employee[]>

  getRunSinglePayRoll: (
    effective_month: string,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpPayRoll>

  getUserPayRolls: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
    start_date: string,
    end_date: string,
  ) => Promise<EmpPayRoll[]>

  getAllEmployeesPayRolls: (
    payroll_month: string,
    transaction: T,
  ) => Promise<EmpPayRoll[]>

  /** released payslips (payroll run) of one employee, optionally of one year */
  getEmployeePayslips: (employeeId: number, year: number | undefined, transaction: T) => Promise<EmpPayRoll[]>
}
