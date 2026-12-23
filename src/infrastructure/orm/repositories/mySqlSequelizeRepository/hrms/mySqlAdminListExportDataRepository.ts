import { TMySqlAdminListExportDataRepoPort } from '@/application/port/mysql/hrms/mySqlAdminListExportDataRepoPort'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import { Module } from '@/infrastructure/orm/sqlize/models/Module'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlAdminListExportDataRepository: TMySqlAdminListExportDataRepoPort = {
  assignAdminHrmsAccess: AssignAdminHrmsAccess,
  department: Department,
  employee: Employee,
  mHrmsRoles: MHrmsRoles,
  module: Module,
  organization: Organization,
}
