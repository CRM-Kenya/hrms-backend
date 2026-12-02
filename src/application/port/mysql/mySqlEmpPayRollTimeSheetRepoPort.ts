import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpPayrollTimesheetIdBody,
  PostApiV1EmpPayrollTimesheetBody,
} from '@/domain/types/models/api.schemas'
import { EmpPayrollTimeSheet } from '@/infrastructure/orm/sqlize/models/EmpPayrollTimeSheet'

export type MySqlEmpPayRollTimeSheetRepoPort<T> = {
  create: (input: PostApiV1EmpPayrollTimesheetBody, transaction: T) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpPayrollTimesheetIdBody ,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpPayrollTimeSheet[]; count: number }>
  getSinglePayRollTimeSheet: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpPayrollTimeSheet>

  employeePayrollTimeSheetReport: (options: {}) => Promise<{
    rows: any[]
    count: number
  }>

  getRunSinglePayRollTimeSheet: (
    effective_month: string,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpPayrollTimeSheet>
}
