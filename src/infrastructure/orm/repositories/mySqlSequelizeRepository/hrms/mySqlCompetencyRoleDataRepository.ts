import { TMySqlCompetencyRoleDataRepoPort } from '@/application/port/mysql/hrms/mySqlCompetencyRoleDataRepoPort'
import { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import { CpRoleUpload } from '@/infrastructure/orm/sqlize/models/CpRoleUpload'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'

export const mySqlCompetencyRoleDataRepository: TMySqlCompetencyRoleDataRepoPort = {
  cpCategory: CpCategory,
  cpCompetency: CpCompetency,
  cpRoleCompetency: CpRoleCompetency,
  cpRoleUpload: CpRoleUpload,
  department: Department,
  mJobRoles: MJobRoles,
}
