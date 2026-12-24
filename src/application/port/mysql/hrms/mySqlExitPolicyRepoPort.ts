import type { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import type { HrExitPolicyInitiator } from '@/infrastructure/orm/sqlize/models/HrExitPolicyInitiator'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'

export type TExitPolicyPaging = { page: number; pageSize: number }

/** Exit policies: the policy, its exit mode detail, who may start an exit and the pay groups it covers */
export type mySqlExitPolicyRepoPort<T> = {
  listPolicies: (filter: { search?: string; exitModeId?: number }, paging: TExitPolicyPaging, transaction: T) => Promise<{ count: number; rows: HrPolicy[] }>
  /** An active exit policy with its detail, initiators and pay groups */
  findPolicy: (id: number, transaction: T) => Promise<HrPolicy | null>
  /** The details of the other active policies of an exit mode, with the policy and its pay groups */
  findDetailsOfMode: (exitModeId: number, exceptPolicyId: number | null, transaction: T) => Promise<HrExitPolicyDetail[]>
  exitModeExists: (id: number, transaction: T) => Promise<boolean>
  createPolicy: (data: Record<string, unknown>, transaction: T) => Promise<HrPolicy>
  updatePolicy: (id: number, data: Record<string, unknown>, transaction: T) => Promise<void>
  findDetail: (policyId: number, transaction: T) => Promise<HrExitPolicyDetail | null>
  createDetail: (data: Record<string, unknown>, transaction: T) => Promise<void>
  updateDetail: (detail: HrExitPolicyDetail, data: Record<string, unknown>, transaction: T) => Promise<void>
  findInitiators: (policyId: number, transaction: T) => Promise<HrExitPolicyInitiator[]>
  deleteInitiators: (policyId: number, transaction: T) => Promise<void>
  createInitiator: (data: Record<string, unknown>, transaction: T) => Promise<HrExitPolicyInitiator>
  deletePayGroups: (policyId: number, transaction: T) => Promise<void>
  createPayGroups: (rows: Record<string, unknown>[], transaction: T) => Promise<void>
  deactivatePolicy: (policy: HrPolicy, actorId: number, transaction: T) => Promise<void>
}
