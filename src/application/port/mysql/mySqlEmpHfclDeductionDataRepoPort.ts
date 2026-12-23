import type { EmpHfclDeductions } from '@/infrastructure/orm/sqlize/models/EmpHfclDeductions'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the EmpHfclDeduction use case reads and writes. */
export type TMySqlEmpHfclDeductionDataRepoPort = {
  empHfclDeductions: typeof EmpHfclDeductions
  employee: typeof Employee
}
