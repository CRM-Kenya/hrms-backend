import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrPolicy } from '@/infrastructure/orm/sqlize/models/HrPolicy'
import type { LeaveDayAdjustment } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustment'
import type { LeaveDayAdjustmentEmployee } from '@/infrastructure/orm/sqlize/models/LeaveDayAdjustmentEmployee'

/** The tables the LeaveDayAdjustment use case reads and writes. */
export type TMySqlLeaveDayAdjustmentDataRepoPort = {
  employee: typeof Employee
  hrPolicy: typeof HrPolicy
  leaveDayAdjustment: typeof LeaveDayAdjustment
  leaveDayAdjustmentEmployee: typeof LeaveDayAdjustmentEmployee
}
