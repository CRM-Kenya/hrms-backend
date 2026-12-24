import { TMySqlPerformanceWorkflowDataRepoPort } from '@/application/port/mysql/hrms/mySqlPerformanceWorkflowDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { PfSetting } from '@/infrastructure/orm/sqlize/models/PfSetting'

export const mySqlPerformanceWorkflowDataRepository: TMySqlPerformanceWorkflowDataRepoPort = {
  employee: Employee,
  pfSetting: PfSetting,
}
