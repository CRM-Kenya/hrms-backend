import { TMySqlPayrollReportsDataRepoPort } from '@/application/port/mysql/mySqlPayrollReportsDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'
import { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeBankDetails } from '@/infrastructure/orm/sqlize/models/EmployeeBankDetails'
import { MBanks } from '@/infrastructure/orm/sqlize/models/MBanks'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlPayrollReportsDataRepository: TMySqlPayrollReportsDataRepoPort = {
  department: Department,
  designation: Designation,
  empCsrDeductions: EmpCsrDeductions,
  empHelbDeductions: EmpHelbDeductions,
  empHfclDeductions: EmpHfclDeductions,
  empMhasibuSaccoDeductions: EmpMhasibuSaccoDeductions,
  empWelfareDeductions: EmpWelfareDeductions,
  employee: Employee,
  employeeBankDetails: EmployeeBankDetails,
  mBanks: MBanks,
  organization: Organization,
}
