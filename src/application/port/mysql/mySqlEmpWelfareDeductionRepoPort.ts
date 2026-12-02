import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpWelfareDeductionsIdBody,
  PostApiV1EmpWelfareDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'

/** Single record for create - used when looping over employee_ids */
export type EmpWelfareDeductionCreateRecord = Omit<
  PostApiV1EmpWelfareDeductionsBody,
  'employee_ids'
> & { employee_id: number }

export type MySqlEmpWelfareDeductionRepoPort<T> = {
  create: (
    input: EmpWelfareDeductionCreateRecord,
    transaction: T,
  ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpWelfareDeductionsIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpWelfareDeductions[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpWelfareDeductions>
}
