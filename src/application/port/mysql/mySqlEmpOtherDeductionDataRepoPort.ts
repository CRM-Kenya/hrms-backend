import type { EmpOtherDeductions } from '@/infrastructure/orm/sqlize/models/EmpOtherDeductions'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the EmpOtherDeduction use case reads and writes. */
export type TMySqlEmpOtherDeductionDataRepoPort = {
  empOtherDeductions: typeof EmpOtherDeductions
  employee: typeof Employee
}
