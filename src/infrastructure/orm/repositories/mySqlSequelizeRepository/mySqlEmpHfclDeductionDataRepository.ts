import { TMySqlEmpHfclDeductionDataRepoPort } from '@/application/port/mysql/mySqlEmpHfclDeductionDataRepoPort'
import { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlEmpHfclDeductionDataRepository: TMySqlEmpHfclDeductionDataRepoPort = {
  empHfclDeductions: EmpHfclDeductions,
  employee: Employee,
}
