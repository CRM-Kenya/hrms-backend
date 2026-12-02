import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpOtherDeductionsIdBody,
  PostApiV1EmpOtherDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'

export type MySqlEmpOtherDeductionRepoPort<T> = {
  create: (
    input: PostApiV1EmpOtherDeductionsBody,
    transaction: T,
  ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpOtherDeductionsIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpOtherDeductions[]; count: number }>
  getSingleDeductions: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpOtherDeductions>

  getSingleEmployeeLeaves: (
    emp_id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
    start_date: string,
    end_date: string,
  ) => Promise<any>
}
