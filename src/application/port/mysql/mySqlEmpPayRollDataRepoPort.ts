import type { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { EmpAdvances } from '@/infrastructure/orm/sqlize/models/EmpAdvances'
import type { EmpLoans } from '@/infrastructure/orm/sqlize/models/EmpLoans'
import type { EmpOtherAllowance } from '@/infrastructure/orm/sqlize/models/EmpOtherAllowance'
import type { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'
import type { EmpPayRoll } from '@/infrastructure/orm/sqlize/models/EmpPayRoll'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import type { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import type { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import type { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import type { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import type { MState } from '@/infrastructure/orm/sqlize/models/MState'
import type { NotificationTemplates } from '@/infrastructure/orm/sqlize/models/NotificationTemplates'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import type { Organization_Bank_Details } from '@/infrastructure/orm/sqlize/models/Organization_Bank_Details'

/** The tables the EmpPayRoll use case reads and writes. */
export type TMySqlEmpPayRollDataRepoPort = {
  allowance: typeof Allowance
  department: typeof Department
  designation: typeof Designation
  empAdvances: typeof EmpAdvances
  empLoans: typeof EmpLoans
  empOtherAllowance: typeof EmpOtherAllowance
  empOtherDeductions: typeof EmpOtherDeductions
  empPayRoll: typeof EmpPayRoll
  employee: typeof Employee
  employeeBankDetails: typeof EmployeeBankDetails
  employee_Salary_Details: typeof Employee_Salary_Details
  mBanks: typeof MBanks
  mCity: typeof MCity
  mCountries: typeof MCountries
  mState: typeof MState
  notificationTemplates: typeof NotificationTemplates
  organization: typeof Organization
  organization_Bank_Details: typeof Organization_Bank_Details
}
