import { TMySqlExitSelfDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitSelfDataRepoPort'
import { AssignHrAttachment } from '@/infrastructure/orm/sqlize/models/AssignHrAttachment'
import { ExitActivity } from '@/infrastructure/orm/sqlize/models/ExitActivity'
import { ExitActivityDependency } from '@/infrastructure/orm/sqlize/models/ExitActivityDependency'
import { ExitRequest } from '@/infrastructure/orm/sqlize/models/ExitRequest'
import { ExitRequestActivity } from '@/infrastructure/orm/sqlize/models/ExitRequestActivity'
import { ExitRequestReason } from '@/infrastructure/orm/sqlize/models/ExitRequestReason'
import { MExitReason } from '@/infrastructure/orm/sqlize/models/MExitReason'
import { MSeparationMaster } from '@/infrastructure/orm/sqlize/models/MSeparationMaster'

export const mySqlExitSelfDataRepository: TMySqlExitSelfDataRepoPort = {
  assignHrAttachment: AssignHrAttachment,
  exitActivity: ExitActivity,
  exitActivityDependency: ExitActivityDependency,
  exitRequest: ExitRequest,
  exitRequestActivity: ExitRequestActivity,
  exitRequestReason: ExitRequestReason,
  mExitReason: MExitReason,
  mSeparationMaster: MSeparationMaster,
}
