import type { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import type { Currency } from '@/infrastructure/orm/sqlize/models/Currency'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import type { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import type { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the EmployeePayrollReport use case reads and writes. */
export type TMySqlEmployeePayrollReportDataRepoPort = {
  allowance: typeof Allowance
  currency: typeof Currency
  department: typeof Department
  designation: typeof Designation
  empPayRoll: typeof EmpPayRoll
  employee: typeof Employee
  employeeBankDetails: typeof EmployeeBankDetails
  employee_Salary_Details: typeof Employee_Salary_Details
  mBanks: typeof MBanks
  organization: typeof Organization
}
