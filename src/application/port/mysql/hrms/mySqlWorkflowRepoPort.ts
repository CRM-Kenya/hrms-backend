import { FindAndCountOptions } from 'sequelize'
import { TModelsArray, TModuleIncludedWithNested } from '@/domain/types/globalTypes'
import {
  PostApiV1HrmsWorkflowsBody,
  PostApiV1HrmsWorkflowsBodyStepsItem,
  PutApiV1HrmsWorkflowsIdBody,
} from '@/domain/types/models/api.schemas'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'

export type TWorkflowStepReference = 'department' | 'designation' | 'job_role' | 'employee'

export type mySqlWorkflowRepoPort<T> = {
  create: (input: PostApiV1HrmsWorkflowsBody, transaction: T) => Promise<ApprovalWorkflow>
  edit: (id: number, input: PutApiV1HrmsWorkflowsIdBody, transaction: T) => Promise<void>
  list: (options: FindAndCountOptions) => Promise<{ rows: ApprovalWorkflow[]; count: number }>
  getSingle: (
    id: number,
    include: TModuleIncludedWithNested<TModelsArray>,
    transaction: T,
  ) => Promise<ApprovalWorkflow | null>
  findByName: (name: string, transaction: T, excludeId?: number) => Promise<ApprovalWorkflow | null>
  listActive: (transaction: T) => Promise<ApprovalWorkflow[]>
  /**
   * Makes steps 1..n of the workflow match the given steps (updating rows with the same step_order or
   * creating them); steps after n are deleted, or deactivated when approval requests already used them.
   */
  saveSteps: (workflowId: number, steps: PostApiV1HrmsWorkflowsBodyStepsItem[], userId: number | undefined, transaction: T) => Promise<void>
  findExistingReferenceIds: (reference: TWorkflowStepReference, ids: number[], transaction: T) => Promise<number[]>
  countUsages: (id: number, transaction: T) => Promise<number>
  activeUsages: (id: number, transaction: T) => Promise<{ area: string; names: string[] }[]>
  delete: (id: number, transaction: T) => Promise<number>
}
