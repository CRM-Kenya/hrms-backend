import { TMySqlEmpOtherDeductionDataRepoPort } from '@/application/port/mysql/mySqlEmpOtherDeductionDataRepoPort'
import { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlEmpOtherDeductionDataRepository: TMySqlEmpOtherDeductionDataRepoPort = {
  empOtherDeductions: EmpOtherDeductions,
  employee: Employee,
}
