import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PutApiV1EmpLoansIdBody,
  PostApiV1EmpLoansBody,
  PostApiV1EmpLoansBodyWardrobeLoanItem,
} from '@/domain/types/models/api.schemas'
import { EmpLoans } from '@/infrastructure/orm/sqlize/models/EmpLoans'

export type MySqlEmpLoanRepoPort<T> = {
  create: (input: PostApiV1EmpLoansBody, transaction: T) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1EmpLoansIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpLoans[]; count: number }>
  getSingleLoans: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<EmpLoans>
  createAdvanceDetails: (
    advanceDetails: PostApiV1EmpLoansBodyWardrobeLoanItem[],
    created_by: number,
    transaction: T,
  ) => Promise<void>
}
