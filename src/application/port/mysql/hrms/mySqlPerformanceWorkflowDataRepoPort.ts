import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

/** The tables the PerformanceWorkflow use case reads and writes. */
export type TMySqlPerformanceWorkflowDataRepoPort = {
  employee: typeof Employee
  pfSetting: typeof PfSetting
}
