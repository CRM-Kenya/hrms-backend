import type { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import type { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import type { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

/** The tables the ExitActivityGenerator use case reads and writes. */
export type TMySqlExitActivityGeneratorDataRepoPort = {
  exitActivity: typeof ExitActivity
  exitActivityExitMode: typeof ExitActivityExitMode
  exitRequestActivity: typeof ExitRequestActivity
}
