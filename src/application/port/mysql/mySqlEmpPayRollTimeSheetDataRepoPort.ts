import type { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { EmpPayrollTimeSheet } from '@/infrastructure/orm/sqlize/models/EmpPayrollTimeSheet'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import type { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import type { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import type { MState } from '@/infrastructure/orm/sqlize/models/MState'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import type { Organization_Bank_Details } from '@/infrastructure/orm/sqlize/models/Organization_Bank_Details'

/** The tables the EmpPayRollTimeSheet use case reads and writes. */
export type TMySqlEmpPayRollTimeSheetDataRepoPort = {
  allowance: typeof Allowance
  department: typeof Department
  designation: typeof Designation
  empPayrollTimeSheet: typeof EmpPayrollTimeSheet
  employee: typeof Employee
  employee_Salary_Details: typeof Employee_Salary_Details
  mCity: typeof MCity
  mCountries: typeof MCountries
  mState: typeof MState
  organization: typeof Organization
  organization_Bank_Details: typeof Organization_Bank_Details
}
