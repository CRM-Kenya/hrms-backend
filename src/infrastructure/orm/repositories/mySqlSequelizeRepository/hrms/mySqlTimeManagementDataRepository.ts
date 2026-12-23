import { TMySqlTimeManagementDataRepoPort } from '@/application/port/mysql/hrms/mySqlTimeManagementDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrAttendance } from '@/infrastructure/orm/sqlize/models/HrAttendance'
import { HrShift } from '@/infrastructure/orm/sqlize/models/HrShift'
import { HrShiftAssignment } from '@/infrastructure/orm/sqlize/models/HrShiftAssignment'
import { HrTimeRequest } from '@/infrastructure/orm/sqlize/models/HrTimeRequest'

export const mySqlTimeManagementDataRepository: TMySqlTimeManagementDataRepoPort = {
  employee: Employee,
  hrAttendance: HrAttendance,
  hrShift: HrShift,
  hrShiftAssignment: HrShiftAssignment,
  hrTimeRequest: HrTimeRequest,
}
