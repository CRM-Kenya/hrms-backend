import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpHfclDeductionsIdBody,
  PostApiV1EmpHfclDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'

/** Single record for create - used when looping over employee_ids */
export type EmpHfclDeductionCreateRecord = Omit<
  PostApiV1EmpHfclDeductionsBody,
  'employee_ids'
> & { employee_id: number }

export type MySqlEmpHfclDeductionRepoPort<T> = {
  create: (
    input: EmpHfclDeductionCreateRecord,
    transaction: T,
  ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpHfclDeductionsIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpHfclDeductions[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpHfclDeductions>
}
