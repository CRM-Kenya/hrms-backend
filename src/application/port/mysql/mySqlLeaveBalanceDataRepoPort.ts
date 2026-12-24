import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'

/** The tables the LeaveBalance use case reads and writes. */
export type TMySqlLeaveBalanceDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
}
