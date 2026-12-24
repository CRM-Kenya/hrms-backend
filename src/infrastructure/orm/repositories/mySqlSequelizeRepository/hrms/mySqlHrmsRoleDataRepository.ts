import { TMySqlHrmsRoleDataRepoPort } from '@/application/port/mysql/hrms/mySqlHrmsRoleDataRepoPort'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'

export const mySqlHrmsRoleDataRepository: TMySqlHrmsRoleDataRepoPort = {
  mHrmsRoles: MHrmsRoles,
}
