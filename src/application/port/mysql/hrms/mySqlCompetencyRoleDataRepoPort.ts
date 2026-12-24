import type { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import type { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import type { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import type { CpRoleUpload } from '@/infrastructure/orm/sqlize/models/CpRoleUpload'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'

/** The tables the CompetencyRole use case reads and writes. */
export type TMySqlCompetencyRoleDataRepoPort = {
  cpCategory: typeof CpCategory
  cpCompetency: typeof CpCompetency
  cpRoleCompetency: typeof CpRoleCompetency
  cpRoleUpload: typeof CpRoleUpload
  department: typeof Department
  mJobRoles: typeof MJobRoles
}
