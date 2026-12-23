import { TMySqlAssignAdminHrmsAccessDataRepoPort } from '@/application/port/mysql/hrms/mySqlAssignAdminHrmsAccessDataRepoPort'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlAssignAdminHrmsAccessDataRepository: TMySqlAssignAdminHrmsAccessDataRepoPort = {
  assignAdminHrmsAccess: AssignAdminHrmsAccess,
  employee: Employee,
  mHrmsRoles: MHrmsRoles,
  organization: Organization,
}
