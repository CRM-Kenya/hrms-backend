import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { MJobRoles } from '@/infrastructure/orm/sqlize/models/MJobRoles'

/** The tables the Redeployment use case reads and writes. */
export type TMySqlRedeploymentDataRepoPort = {
  department: typeof Department
  mJobRoles: typeof MJobRoles
}
