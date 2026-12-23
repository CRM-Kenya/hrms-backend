import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import type { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import type { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import type { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'
import type { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import type { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the PayrollReports use case reads and writes. */
export type TMySqlPayrollReportsDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  empCsrDeductions: typeof EmpCsrDeductions
  empHelbDeductions: typeof EmpHelbDeductions
  empHfclDeductions: typeof EmpHfclDeductions
  empMhasibuSaccoDeductions: typeof EmpMhasibuSaccoDeductions
  empWelfareDeductions: typeof EmpWelfareDeductions
  employee: typeof Employee
  employeeBankDetails: typeof EmployeeBankDetails
  mBanks: typeof MBanks
  organization: typeof Organization
}
