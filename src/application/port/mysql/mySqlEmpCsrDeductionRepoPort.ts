import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpCsrDeductionsIdBody,
  PostApiV1EmpCsrDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'

/** Single record for create - used when looping over employee_ids */
export type EmpCsrDeductionCreateRecord = Omit<
  PostApiV1EmpCsrDeductionsBody,
  'employee_ids'
> & { employee_id: number }

export type MySqlEmpCsrDeductionRepoPort<T> = {
  create: (
    input: EmpCsrDeductionCreateRecord,
    transaction: T,
  ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpCsrDeductionsIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpCsrDeductions[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpCsrDeductions>
}
