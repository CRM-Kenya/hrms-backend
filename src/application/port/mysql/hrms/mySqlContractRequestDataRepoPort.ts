import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'
import type { EmployeeContractRequest } from '@/infrastructure/orm/sqlize/models/EmployeeContractRequest'
import type { EmployeesHistory } from '@/infrastructure/orm/sqlize/models/EmployeesHistory'

/** The tables the ContractRequest use case reads and writes. */
export type TMySqlContractRequestDataRepoPort = {
  employee: typeof Employee
  employeeContract: typeof EmployeeContract
  employeeContractRequest: typeof EmployeeContractRequest
  employeesHistory: typeof EmployeesHistory
}
