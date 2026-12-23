import { TMySqlPerformanceParticipantsDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceParticipantsDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'

export const mySqlPerformanceParticipantsDataRepository: TMySqlPerformanceParticipantsDataRepoPort = {
  employee: Employee,
  employeeGroupMember: EmployeeGroupMember,
  pfCycle: PfCycle,
}
