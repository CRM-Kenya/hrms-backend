import type { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'

export type TAudienceTargetRow = { target_type: string; target_id: number | null; owner_type: string; owner_id: number; purpose: string; created_by: number }

/** Who is picked in the recipient / assignee blocks of the exit screens (hr_audience_targets) */
export type mySqlExitTargetsRepoPort<T> = {
  findTargetsOfOwner: (ownerType: string, ownerId: number, transaction: T) => Promise<HrAudienceTarget[]>
  findTargetsOfOwners: (ownerType: string, ownerIds: number[], transaction: T) => Promise<HrAudienceTarget[]>
  deleteTargetsOfPurposes: (ownerType: string, ownerId: number, purposes: string[], transaction: T) => Promise<void>
  deleteTargetsOfOwners: (ownerType: string, ownerIds: number[], transaction: T) => Promise<number>
  createTargets: (rows: TAudienceTargetRow[], transaction: T) => Promise<void>
}
