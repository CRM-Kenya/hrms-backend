import { TMySqlEmpLoanDataRepoPort } from '@/application/port/mysql/mySqlEmpLoanDataRepoPort'
import { EmpLoans } from '@/infrastructure/orm/sqlize/models/EmpLoans'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlEmpLoanDataRepository: TMySqlEmpLoanDataRepoPort = {
  empLoans: EmpLoans,
  employee: Employee,
  organization: Organization,
}
