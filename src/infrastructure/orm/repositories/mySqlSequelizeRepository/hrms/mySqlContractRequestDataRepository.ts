import { TMySqlContractRequestDataRepoPort } from '@/application/port/mysql/hrms/mySqlContractRequestDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeContract } from '@/infrastructure/orm/sqlize/models/EmployeeContract'
import { EmployeeContractRequest } from '@/infrastructure/orm/sqlize/models/EmployeeContractRequest'
import { EmployeesHistory } from '@/infrastructure/orm/sqlize/models/EmployeesHistory'

export const mySqlContractRequestDataRepository: TMySqlContractRequestDataRepoPort = {
  employee: Employee,
  employeeContract: EmployeeContract,
  employeeContractRequest: EmployeeContractRequest,
  employeesHistory: EmployeesHistory,
}
