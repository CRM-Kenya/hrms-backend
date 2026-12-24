import type { EmpLoans } from '@/infrastructure/orm/sqlize/models/EmpLoans'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the EmpLoan use case reads and writes. */
export type TMySqlEmpLoanDataRepoPort = {
  empLoans: typeof EmpLoans
  employee: typeof Employee
  organization: typeof Organization
}
