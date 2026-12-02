import { TModelsArray, TModuleIncluded } from '@/domain/types/globalTypes'
import {
  PostApiV1LeavePlansBody,
  PostApiV1LeavePlansBodyApproverItem,
  PutApiV1LeavePlansIdBody,
  StatusCount,
} from '@/domain/types/models/api.schemas'
import { LeavePlan } from '@/infrastructure/orm/sqlize/models/LeavePlan'
import { FindAndCountOptions } from 'sequelize'

/** Fields of a policy based plan block (B107) */
export type TPolicyLeavePlanInput = Partial<
  Pick<
    LeavePlan,
    | 'emp_id'
    | 'req_id'
    | 'policy_id'
    | 'plan_year'
    | 'from_date'
    | 'to_date'
    | 'leave_days'
    | 'working_days'
    | 'remarks'
    | 'code'
    | 'status_id'
    | 'status_by_supervisor'
    | 'status_by_manager'
    | 'approved_by_manager'
    | 'rejected_by'
  >
>

export type mySqlLeavePlanRepoPort<T> = {
  create: (input: PostApiV1LeavePlansBody, transaction: T) => Promise<number>
  createQueryApprover: (
      queryApprover: PostApiV1LeavePlansBodyApproverItem[],
      leavePlanID: number,
      transaction: T,
    ) => Promise<void>
  updateQueryApprover: (
      leavePlanID: number,
      transaction: T,
    ) => Promise<void>
  edit: (
    id: number,
    input: PutApiV1LeavePlansIdBody,
    transaction: T,
  ) => Promise<void>
  list: (options: {}) => Promise<{ rows: LeavePlan[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncluded<TModelsArray>,
    transaction: T,
  ) => Promise<LeavePlan>
  getStatusCounts: (transaction: T, emp_id: number,start_date?: Date, end_date?: Date) => Promise<StatusCount[]>
  getAll: (transaction: T) => Promise<LeavePlan[]>
  /** B107: plans with employee and policy (pending approvals list) */
  getPlansByIds: (ids: number[], transaction: T) => Promise<LeavePlan[]>
  getPlan: (id: number, transaction: T) => Promise<LeavePlan | null>
  nextCode: (transaction: T) => Promise<string>
  createPolicyPlan: (input: TPolicyLeavePlanInput, transaction: T) => Promise<LeavePlan>
  updatePlan: (id: number, input: TPolicyLeavePlanInput, transaction: T) => Promise<void>
  deletePlan: (id: number, transaction: T) => Promise<void>
  /** Plan blocks of the employee for a policy and year */
  listEmployeePlans: (empId: number, policyId: number, year: number, transaction: T) => Promise<LeavePlan[]>
  /** Plan blocks of the employee in the given statuses overlapping the period */
  findOverlappingPlans: (empId: number, fromDate: string, toDate: string, statusIds: number[], transaction: T, excludeId?: number) => Promise<LeavePlan[]>
  listPlanHistory: (options: FindAndCountOptions) => Promise<{ rows: LeavePlan[]; count: number }>
}
