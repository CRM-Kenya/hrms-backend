import {
  TModelsArray,
  TModuleIncludedWithExcluded,
} from '@/domain/types/globalTypes'
import {
  PostApiV1FinalSettlementBody,
  PostApiV1FinalSettlementBodyAllowancesItem,
  PostApiV1FinalSettlementBodyRecruitmentExpensesItem,
  PutApiV1FinalSettlementIdBody,
  PutApiV1FinalSettlementIdBodyAllowancesItem,
  PutApiV1FinalSettlementIdBodyRecruitmentExpensesItem,
} from '@/domain/types/models/api.schemas'
import { EmpFinalSettlement } from '@/infrastructure/orm/sqlize/models/EmpFinalSettlement'
import { EmpFinalSettlementAllowance } from '@/infrastructure/orm/sqlize/models/EmpFinalSettlementAllowance'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmpSettlementRecruitmentExpenses } from '@/infrastructure/orm/sqlize/models/EmpSettlementRecruitmentExpenses'

interface SettlementWithDetails {
  settlement: EmpFinalSettlement | null
  allowanceDetails: EmpFinalSettlementAllowance[]
  recruitmentExpenses: EmpSettlementRecruitmentExpenses[]
}

export type MySqlEmpFinalSettlementRepoPort<T> = {
  create: (input: PostApiV1FinalSettlementBody, transaction: T) => Promise<number>
  createAllowance: (
    allowances: PostApiV1FinalSettlementBodyAllowancesItem[],
    final_settlement_id: number,
    transaction: T,
  ) => Promise<void>
  createRecruitmentExpenses: (
    recruitmentExpenses: PostApiV1FinalSettlementBodyRecruitmentExpensesItem[],
    final_settlement_id: number,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: EmpFinalSettlement[]; count: number }>
  //getAll: (transaction: T) => Promise<EmpFinalSettlement[]>
  getSingle: (
    id: number,
    include: TModuleIncludedWithExcluded<TModelsArray>,
    transaction: T,
  ) => Promise<SettlementWithDetails>
  update: (
    id: number,
    input: PutApiV1FinalSettlementIdBody,
    transaction: T,
  ) => Promise<void>
  updateAllowance: (
    id: number,
    input: PutApiV1FinalSettlementIdBodyAllowancesItem[],
    transaction: T,
  ) => Promise<void>
  updateRecruitmentExpenses: (
    id: number,
    input: PutApiV1FinalSettlementIdBodyRecruitmentExpensesItem[],
    transaction: T,
  ) => Promise<void>
   empWorkingDays:  (
  transaction: T,
  emp_id: number,
  start_date: string,
  end_date: string,
) => Promise<Employee | null>

}
