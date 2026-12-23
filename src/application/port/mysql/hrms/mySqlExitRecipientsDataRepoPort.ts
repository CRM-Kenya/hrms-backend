import type { AssignAdminHrmsAccess } from '@/infrastructure/orm/sqlize/models/AssignAdminHrmsAccess'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'

/** The tables the ExitRecipients use case reads and writes. */
export type TMySqlExitRecipientsDataRepoPort = {
  assignAdminHrmsAccess: typeof AssignAdminHrmsAccess
  department: typeof Department
  employee: typeof Employee
  employeeGroupMember: typeof EmployeeGroupMember
}
