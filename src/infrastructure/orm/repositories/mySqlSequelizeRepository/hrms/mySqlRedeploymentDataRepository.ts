import { TMySqlRedeploymentDataRepoPort } from '@/application/port/mysql/hrms/mySqlRedeploymentDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'

export const mySqlRedeploymentDataRepository: TMySqlRedeploymentDataRepoPort = {
  department: Department,
  mJobRoles: MJobRoles,
}
