import { FindAndCountOptions } from 'sequelize'
import {
  PostApiV1HrmsLeavePoliciesBodyNotificationsItem,
  PostApiV1HrmsLeavePoliciesBodyPaygradesItem,
} from '@/domain/types/models/api.schemas'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { HrLeavePolicyDetail } from '@/infrastructure/orm/sqlize/models/HrLeavePolicyDetail'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { MLeaveRequestType } from '@/infrastructure/orm/sqlize/models/MLeaveRequestType'
import { ApprovalWorkflow } from '@/infrastructure/orm/sqlize/models/ApprovalWorkflow'

/** hr_policies columns captured on the Information step */
export type TLeavePolicyHeader = Partial<
  Pick<
    HrPolicy,
    | 'code'
    | 'organization_id'
    | 'title'
    | 'description'
    | 'employee_category'
    | 'approval_workflow_id'
    | 'is_visible_to_all'
    | 'require_proof'
    | 'is_splittable'
    | 'is_accrued'
    | 'is_prorated'
    | 'apply_all_paygrades'
    | 'is_active'
    | 'created_by'
    | 'updated_by'
  >
>

/** hr_leave_policy_details columns (Information + Approval steps) */
export type TLeavePolicyDetail = Partial<Omit<HrLeavePolicyDetail, 'id' | 'policy_id' | 'policy' | 'leave_type' | 'dependent_policy'>>

export type TLeavePolicyUsage = {
  requests: number
  balances: number
  plans: number
  adjustments: number
  approvals: number
  dependents: number
}

export type mySqlLeavePolicyRepoPort<T> = {
  list: (options: FindAndCountOptions) => Promise<{ rows: HrPolicy[]; count: number }>
  listActive: (transaction: T) => Promise<HrPolicy[]>
  /** Policy with leave settings, workflow steps, paygrades and notifications (with recipients) */
  getSingle: (id: number, transaction: T) => Promise<HrPolicy | null>
  /** Leave policies with their leave settings and paygrades (all active ones when ids is null) */
  listWithSettings: (ids: number[] | null, transaction: T, includeInactive?: boolean) => Promise<HrPolicy[]>
  findByTitle: (title: string, transaction: T, excludeId?: number) => Promise<HrPolicy | null>
  findByTitles: (titles: string[], transaction: T) => Promise<HrPolicy[]>
  nextCode: (transaction: T) => Promise<string>
  create: (input: TLeavePolicyHeader, transaction: T) => Promise<HrPolicy>
  update: (id: number, input: TLeavePolicyHeader, transaction: T) => Promise<void>
  /** Creates or updates the 1:1 leave settings of the policy */
  saveDetail: (policyId: number, input: TLeavePolicyDetail, userId: number | undefined, transaction: T) => Promise<void>
  /** Replaces the paygrades of the policy */
  savePaygrades: (policyId: number, paygrades: PostApiV1HrmsLeavePoliciesBodyPaygradesItem[], userId: number | undefined, transaction: T) => Promise<void>
  /** Replaces the resumption / commencement notification settings (and recipients) of the policy */
  saveNotifications: (
    policyId: number,
    moduleId: number,
    notifications: PostApiV1HrmsLeavePoliciesBodyNotificationsItem[],
    userId: number | undefined,
    transaction: T,
  ) => Promise<void>
  findModuleIdByCode: (code: string, transaction: T) => Promise<number | null>
  getLeaveType: (id: number, transaction: T) => Promise<MLeaveRequestType | null>
  findLeaveTypeByName: (name: string, transaction: T) => Promise<MLeaveRequestType | null>
  createLeaveType: (name: string, transaction: T) => Promise<MLeaveRequestType>
  updateLeaveType: (id: number, input: Partial<Pick<MLeaveRequestType, 'name' | 'is_active'>>, transaction: T) => Promise<void>
  /** Policy that already uses the leave type (other than excludePolicyId) */
  findPolicyByLeaveType: (leaveTypeId: number, transaction: T, excludePolicyId?: number) => Promise<HrLeavePolicyDetail | null>
  getActiveWorkflow: (id: number, transaction: T) => Promise<ApprovalWorkflow | null>
  findWorkflowsByNames: (names: string[], transaction: T) => Promise<ApprovalWorkflow[]>
  findExistingPaygradeIds: (ids: number[], transaction: T) => Promise<number[]>
  findPaygradesByNames: (names: string[], transaction: T) => Promise<Designation[]>
  listPaygrades: (options: FindAndCountOptions) => Promise<{ rows: Designation[]; count: number }>
  countUsages: (id: number, transaction: T) => Promise<TLeavePolicyUsage>
  delete: (id: number, transaction: T) => Promise<void>
}
