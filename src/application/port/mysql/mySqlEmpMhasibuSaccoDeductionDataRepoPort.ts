import type { EmpMhasibuSaccoDeductions } from '@/infrastructure/orm/sqlize/models/EmpMhasibuSaccoDeductions'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the EmpMhasibuSaccoDeduction use case reads and writes. */
export type TMySqlEmpMhasibuSaccoDeductionDataRepoPort = {
  empMhasibuSaccoDeductions: typeof EmpMhasibuSaccoDeductions
  employee: typeof Employee
}
