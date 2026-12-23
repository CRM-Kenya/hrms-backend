import { TMySqlExitOngoingDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitOngoingDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

export const mySqlExitOngoingDataRepository: TMySqlExitOngoingDataRepoPort = {
  employee: Employee,
  exitActivity: ExitActivity,
  exitRequest: ExitRequest,
  exitRequestActivity: ExitRequestActivity,
}
