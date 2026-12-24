import { TMySqlPerformanceOrganizationDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceOrganizationDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

export const mySqlPerformanceOrganizationDataRepository: TMySqlPerformanceOrganizationDataRepoPort = {
  employee: Employee,
  organization: Organization,
}
