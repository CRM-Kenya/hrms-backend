import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { EmployeeGroupMember } from '@/infrastructure/orm/sqlize/models/EmployeeGroupMember'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'

/** The tables the PerformanceParticipants use case reads and writes. */
export type TMySqlPerformanceParticipantsDataRepoPort = {
  employee: typeof Employee
  employeeGroupMember: typeof EmployeeGroupMember
  pfCycle: typeof PfCycle
}
