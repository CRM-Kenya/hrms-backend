import type { EmpCsrDeductions } from '@/infrastructure/orm/sqlize/models/EmpCsrDeductions'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the EmpCsrDeduction use case reads and writes. */
export type TMySqlEmpCsrDeductionDataRepoPort = {
  empCsrDeductions: typeof EmpCsrDeductions
  employee: typeof Employee
}
