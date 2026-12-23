import { TMySqlLeaveBalanceDataRepoPort } from '@/application/port/mysql/mySqlLeaveBalanceDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'

export const mySqlLeaveBalanceDataRepository: TMySqlLeaveBalanceDataRepoPort = {
  department: Department,
  designation: Designation,
}
