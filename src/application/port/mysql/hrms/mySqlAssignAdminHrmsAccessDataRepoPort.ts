import type { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the AssignAdminHrmsAccess use case reads and writes. */
export type TMySqlAssignAdminHrmsAccessDataRepoPort = {
  assignAdminHrmsAccess: typeof AssignAdminHrmsAccess
  employee: typeof Employee
  mHrmsRoles: typeof MHrmsRoles
  organization: typeof Organization
}
