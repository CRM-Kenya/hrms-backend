import type { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'

/** The tables the ExitTargets use case reads and writes. */
export type TMySqlExitTargetsDataRepoPort = {
  hrAudienceTarget: typeof HrAudienceTarget
}
