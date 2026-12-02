import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpHelbDeductionsIdBody,
  PostApiV1EmpHelbDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'

/** Single record for create - used when looping over employee_ids */
export type EmpHelbDeductionCreateRecord = Omit<
  PostApiV1EmpHelbDeductionsBody,
  'employee_ids'
> & { employee_id: number }

export type MySqlEmpHelbDeductionRepoPort<T> = {
  create: (
    input: EmpHelbDeductionCreateRecord,
    transaction: T,
  ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpHelbDeductionsIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpHelbDeductions[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpHelbDeductions>
}
