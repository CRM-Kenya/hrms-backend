import { TMySqlExitRecipientsDataRepoPort } from '@/application/port/mysql/hrms/mySqlExitRecipientsDataRepoPort'
import { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'

export const mySqlExitRecipientsDataRepository: TMySqlExitRecipientsDataRepoPort = {
  assignAdminHrmsAccess: AssignAdminHrmsAccess,
  department: Department,
  employee: Employee,
  employeeGroupMember: EmployeeGroupMember,
}
