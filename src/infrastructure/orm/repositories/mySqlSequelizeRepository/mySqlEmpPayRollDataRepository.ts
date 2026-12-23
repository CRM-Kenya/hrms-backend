import { TMySqlEmpPayRollDataRepoPort } from '@/application/port/mysql/mySqlEmpPayRollDataRepoPort'
import { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { EmpAdvances } from '@/infrastructure/orm/sqlize/models/EmpAdvances'
import { EmpLoans } from '@/infrastructure/orm/sqlize/models/EmpLoans'
import { EmpOtherAllowance } from '@/infrastructure/orm/sqlize/models/EmpOtherAllowance'
import { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { Organization_Bank_Details } from '@/infrastructure/orm/sqlize/models/Organization_Bank_Details'

export const mySqlEmpPayRollDataRepository: TMySqlEmpPayRollDataRepoPort = {
  allowance: Allowance,
  department: Department,
  designation: Designation,
  empAdvances: EmpAdvances,
  empLoans: EmpLoans,
  empOtherAllowance: EmpOtherAllowance,
  empOtherDeductions: EmpOtherDeductions,
  empPayRoll: EmpPayRoll,
  employee: Employee,
  employeeBankDetails: EmployeeBankDetails,
  employee_Salary_Details: Employee_Salary_Details,
  mBanks: MBanks,
  mCity: MCity,
  mCountries: MCountries,
  mState: MState,
  notificationTemplates: NotificationTemplates,
  organization: Organization,
  organization_Bank_Details: Organization_Bank_Details,
}
