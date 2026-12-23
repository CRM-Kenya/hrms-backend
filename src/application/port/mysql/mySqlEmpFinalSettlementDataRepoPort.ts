import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { EmpFinalSettlement } from '@/infrastructure/orm/sqlize/models/EmpFinalSettlement'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { Employee_Login } from '@/infrastructure/orm/sqlize/models/Employee_Login'
import type { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'
import type { StaffWelfareFund } from '@/infrastructure/orm/sqlize/models/StaffWelfareFund'

/** The tables the EmpFinalSettlement use case reads and writes. */
export type TMySqlEmpFinalSettlementDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  empFinalSettlement: typeof EmpFinalSettlement
  employee: typeof Employee
  employee_Login: typeof Employee_Login
  notificationTemplates: typeof NotificationTemplates
  staffWelfareFund: typeof StaffWelfareFund
}
