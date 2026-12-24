import { TMySqlEmpPayRollTimeSheetDataRepoPort } from '@/application/port/mysql/mySqlEmpPayRollTimeSheetDataRepoPort'
import { Allowance } from '@/infrastructure/orm/sqlize/models/Allowance'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { EmpPayrollTimeSheet } from '@/infrastructure/orm/sqlize/models/EmpPayrollTimeSheet'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Employee_Salary_Details } from '@/infrastructure/orm/sqlize/models/Employee_Salary_Details'
import { MCity } from '@/infrastructure/orm/sqlize/models/MCity'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { Organization_Bank_Details } from '@/infrastructure/orm/sqlize/models/Organization_Bank_Details'

export const mySqlEmpPayRollTimeSheetDataRepository: TMySqlEmpPayRollTimeSheetDataRepoPort = {
  allowance: Allowance,
  department: Department,
  designation: Designation,
  empPayrollTimeSheet: EmpPayrollTimeSheet,
  employee: Employee,
  employee_Salary_Details: Employee_Salary_Details,
  mCity: MCity,
  mCountries: MCountries,
  mState: MState,
  organization: Organization,
  organization_Bank_Details: Organization_Bank_Details,
}
