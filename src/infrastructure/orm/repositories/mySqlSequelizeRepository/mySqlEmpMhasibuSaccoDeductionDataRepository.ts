import { TMySqlEmpMhasibuSaccoDeductionDataRepoPort } from '@/application/port/mysql/mySqlEmpMhasibuSaccoDeductionDataRepoPort'
import { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlEmpMhasibuSaccoDeductionDataRepository: TMySqlEmpMhasibuSaccoDeductionDataRepoPort = {
  empMhasibuSaccoDeductions: EmpMhasibuSaccoDeductions,
  employee: Employee,
}
