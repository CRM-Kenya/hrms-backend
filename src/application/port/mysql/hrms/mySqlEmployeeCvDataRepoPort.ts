import type { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'

/** The tables the EmployeeCv use case reads and writes. */
export type TMySqlEmployeeCvDataRepoPort = {
  assignEmployeeAttachment: typeof AssignEmployeeAttachment
}
