import type { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import type { Module } from '@/infrastructure/orm/sqlize/models/Module'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the AdminListExport use case reads and writes. */
export type TMySqlAdminListExportDataRepoPort = {
  assignAdminHrmsAccess: typeof AssignAdminHrmsAccess
  department: typeof Department
  employee: typeof Employee
  mHrmsRoles: typeof MHrmsRoles
  module: typeof Module
  organization: typeof Organization
}
