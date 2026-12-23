import { TMySqlExitReminderDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitReminderDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

export const mySqlExitReminderDataRepository: TMySqlExitReminderDataRepoPort = {
  employee: Employee,
  exitActivity: ExitActivity,
  exitRequest: ExitRequest,
  exitRequestActivity: ExitRequestActivity,
}
