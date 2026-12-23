import type { HrExitPolicyDetail } from '@/infrastructure/orm/sqlize/models/HrExitPolicyDetail'
import type { HrExitPolicyInitiator } from '@/infrastructure/orm/sqlize/models/HrExitPolicyInitiator'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import type { HrPolicyDesignation } from '@/infrastructure/orm/sqlize/models/HrPolicyDesignation'
import type { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'

/** The tables the ExitPolicy use case reads and writes. */
export type TMySqlExitPolicyDataRepoPort = {
  hrExitPolicyDetail: typeof HrExitPolicyDetail
  hrExitPolicyInitiator: typeof HrExitPolicyInitiator
  hrPolicy: typeof HrPolicy
  hrPolicyDesignation: typeof HrPolicyDesignation
  mSeparationMaster: typeof MSeparationMaster
}
