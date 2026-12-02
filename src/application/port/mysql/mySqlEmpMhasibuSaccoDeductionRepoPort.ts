import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpMhasibuSaccoDeductionsIdBody,
  PostApiV1EmpMhasibuSaccoDeductionsBody,
} from '@/domain/types/models/api.schemas'
import { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'

/** Single record for create - used when looping over employee_ids */
export type EmpMhasibuSaccoDeductionCreateRecord = Omit<
  PostApiV1EmpMhasibuSaccoDeductionsBody,
  'employee_ids'
> & { employee_id: number }

export type MySqlEmpMhasibuSaccoDeductionRepoPort<T> = {
  create: (
    input: EmpMhasibuSaccoDeductionCreateRecord,
    transaction: T,
  ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpMhasibuSaccoDeductionsIdBody,
    transaction: T,
  ) => Promise<void>
  list: (
    options: {},
  ) => Promise<{ rows: EmpMhasibuSaccoDeductions[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpMhasibuSaccoDeductions>
}
