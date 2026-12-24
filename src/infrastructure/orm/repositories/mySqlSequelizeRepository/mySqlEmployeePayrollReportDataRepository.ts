import { TMySqlEmployeePayrollReportDataRepoPort } from '@/application/port/mysql/mySqlEmployeePayrollReportDataRepoPort'
import { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import { Currency } from '@/infrastructure/orm/sqlize/models/Currency'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlEmployeePayrollReportDataRepository: TMySqlEmployeePayrollReportDataRepoPort = {
  allowance: Allowance,
  currency: Currency,
  department: Department,
  designation: Designation,
  empPayRoll: EmpPayRoll,
  employee: Employee,
  employeeBankDetails: EmployeeBankDetails,
  employee_Salary_Details: Employee_Salary_Details,
  mBanks: MBanks,
  organization: Organization,
}
