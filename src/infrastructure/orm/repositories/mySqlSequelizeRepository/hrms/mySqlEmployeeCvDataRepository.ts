import { TMySqlEmployeeCvDataRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeCvDataRepoPort'
import { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'

export const mySqlEmployeeCvDataRepository: TMySqlEmployeeCvDataRepoPort = {
  assignEmployeeAttachment: AssignEmployeeAttachment,
}
