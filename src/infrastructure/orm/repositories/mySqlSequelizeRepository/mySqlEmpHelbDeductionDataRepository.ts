import { TMySqlEmpHelbDeductionDataRepoPort } from '@/application/port/mysql/mySqlEmpHelbDeductionDataRepoPort'
import { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlEmpHelbDeductionDataRepository: TMySqlEmpHelbDeductionDataRepoPort = {
  empHelbDeductions: EmpHelbDeductions,
  employee: Employee,
}
