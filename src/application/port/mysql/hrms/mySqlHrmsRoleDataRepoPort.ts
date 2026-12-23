import type { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'

/** The tables the HrmsRole use case reads and writes. */
export type TMySqlHrmsRoleDataRepoPort = {
  mHrmsRoles: typeof MHrmsRoles
}
