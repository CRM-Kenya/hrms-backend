import { TMySqlCompetencySharedDataRepoPort } from '@/application/port/mysql/hrms/mySqlCompetencySharedDataRepoPort'
import { CpBulkAction } from '@/infrastructure/orm/sqlize/models/CpBulkAction'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import { CpSetting } from '@/infrastructure/orm/sqlize/models/CpSetting'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlCompetencySharedDataRepository: TMySqlCompetencySharedDataRepoPort = {
  cpBulkAction: CpBulkAction,
  cpCompetency: CpCompetency,
  cpRoleCompetency: CpRoleCompetency,
  cpSetting: CpSetting,
  employee: Employee,
}
