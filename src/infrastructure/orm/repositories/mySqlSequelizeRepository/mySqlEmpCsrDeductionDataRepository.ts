import { TMySqlEmpCsrDeductionDataRepoPort } from '@/application/port/mysql/mySqlEmpCsrDeductionDataRepoPort'
import { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlEmpCsrDeductionDataRepository: TMySqlEmpCsrDeductionDataRepoPort = {
  empCsrDeductions: EmpCsrDeductions,
  employee: Employee,
}
