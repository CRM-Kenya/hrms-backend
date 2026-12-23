import type { AssignHrAttachment } from '@/infrastructure/orm/sqlize/models/AssignHrAttachment'
import type { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import type { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import type { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import type { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import type { ExitRequestReason } from '@/infrastructure/orm/sqlize/models/ExitRequestReason'
import type { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import type { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'

/** The tables the ExitSelf use case reads and writes. */
export type TMySqlExitSelfDataRepoPort = {
  assignHrAttachment: typeof AssignHrAttachment
  exitActivity: typeof ExitActivity
  exitActivityDependency: typeof ExitActivityDependency
  exitRequest: typeof ExitRequest
  exitRequestActivity: typeof ExitRequestActivity
  exitRequestReason: typeof ExitRequestReason
  mExitReason: typeof MExitReason
  mSeparationMaster: typeof MSeparationMaster
}
