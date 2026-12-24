import { TMySqlOnboardingCommonDataRepoPort } from '@/application/port/mysql/hrms/mySqlOnboardingCommonDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlOnboardingCommonDataRepository: TMySqlOnboardingCommonDataRepoPort = {
  department: Department,
  designation: Designation,
  employee: Employee,
}
