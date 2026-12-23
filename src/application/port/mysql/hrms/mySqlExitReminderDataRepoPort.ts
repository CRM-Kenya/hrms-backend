import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import type { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import type { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

/** The tables the ExitReminder use case reads and writes. */
export type TMySqlExitReminderDataRepoPort = {
  employee: typeof Employee
  exitActivity: typeof ExitActivity
  exitRequest: typeof ExitRequest
  exitRequestActivity: typeof ExitRequestActivity
}
