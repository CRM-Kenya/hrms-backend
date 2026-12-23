import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrAttendance } from '@/infrastructure/orm/sqlize/models/HrAttendance'
import type { HrShift } from '@/infrastructure/orm/sqlize/models/HrShift'
import type { HrShiftAssignment } from '@/infrastructure/orm/sqlize/models/HrShiftAssignment'
import type { HrTimeRequest } from '@/infrastructure/orm/sqlize/models/HrTimeRequest'

/** The tables the TimeManagement use case reads and writes. */
export type TMySqlTimeManagementDataRepoPort = {
  employee: typeof Employee
  hrAttendance: typeof HrAttendance
  hrShift: typeof HrShift
  hrShiftAssignment: typeof HrShiftAssignment
  hrTimeRequest: typeof HrTimeRequest
}
