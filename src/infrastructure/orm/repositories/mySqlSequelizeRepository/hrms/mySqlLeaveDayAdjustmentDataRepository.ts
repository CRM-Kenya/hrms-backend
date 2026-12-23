import { TMySqlLeaveDayAdjustmentDataRepoPort } from '@/application/port/mysql/hrms/mySqlLeaveDayAdjustmentDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import { LeaveDayAdjustment } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustment'
import { LeaveDayAdjustmentEmployee } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentEmployee'

export const mySqlLeaveDayAdjustmentDataRepository: TMySqlLeaveDayAdjustmentDataRepoPort = {
  employee: Employee,
  hrPolicy: HrPolicy,
  leaveDayAdjustment: LeaveDayAdjustment,
  leaveDayAdjustmentEmployee: LeaveDayAdjustmentEmployee,
}
