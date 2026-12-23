import { TMySqlExitActivityGeneratorDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitActivityGeneratorDataRepoPort'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityExitMode } from '@/infrastructure/orm/sqlize/models/ExitActivityExitMode'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'

export const mySqlExitActivityGeneratorDataRepository: TMySqlExitActivityGeneratorDataRepoPort = {
  exitActivity: ExitActivity,
  exitActivityExitMode: ExitActivityExitMode,
  exitRequestActivity: ExitRequestActivity,
}
