import { TMySqlEmpWelfareDeductionDataRepoPort } from '@/application/port/mysql/mySqlEmpWelfareDeductionDataRepoPort'
import { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlEmpWelfareDeductionDataRepository: TMySqlEmpWelfareDeductionDataRepoPort = {
  empWelfareDeductions: EmpWelfareDeductions,
  employee: Employee,
}
