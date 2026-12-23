import type { EmpWelfareDeductions } from '@/infrastructure/orm/sqlize/models/EmpWelfareDeductions'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the EmpWelfareDeduction use case reads and writes. */
export type TMySqlEmpWelfareDeductionDataRepoPort = {
  empWelfareDeductions: typeof EmpWelfareDeductions
  employee: typeof Employee
}
