import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'

/** The tables the PerformanceOrganization use case reads and writes. */
export type TMySqlPerformanceOrganizationDataRepoPort = {
  employee: typeof Employee
  organization: typeof Organization
}
