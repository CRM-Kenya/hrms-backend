import type { EmpHelbDeductions } from '@/infrastructure/orm/sqlize/models/EmpHelbDeductions'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the EmpHelbDeduction use case reads and writes. */
export type TMySqlEmpHelbDeductionDataRepoPort = {
  empHelbDeductions: typeof EmpHelbDeductions
  employee: typeof Employee
}
