import { TMySqlEmpFinalSettlementDataRepoPort } from '@/application/port/mysql/mySqlEmpFinalSettlementDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { EmpFinalSettlement } from '@/infrastructure/orm/sqlize/models/EmpFinalSettlement'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Employee_Login } from '@/infrastructure/orm/sqlize/models/Employee_Login'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'
import { StaffWelfareFund } from '@/infrastructure/orm/sqlize/models/StaffWelfareFund'

export const mySqlEmpFinalSettlementDataRepository: TMySqlEmpFinalSettlementDataRepoPort = {
  department: Department,
  designation: Designation,
  empFinalSettlement: EmpFinalSettlement,
  employee: Employee,
  employee_Login: Employee_Login,
  notificationTemplates: NotificationTemplates,
  staffWelfareFund: StaffWelfareFund,
}
