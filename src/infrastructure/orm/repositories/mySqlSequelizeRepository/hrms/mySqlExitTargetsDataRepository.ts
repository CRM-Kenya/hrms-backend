import { TMySqlExitTargetsDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitTargetsDataRepoPort'
import { HrAudienceTarget } from '@/infrastructure/orm/sqlize/models/HrAudienceTarget'

export const mySqlExitTargetsDataRepository: TMySqlExitTargetsDataRepoPort = {
  hrAudienceTarget: HrAudienceTarget,
}
