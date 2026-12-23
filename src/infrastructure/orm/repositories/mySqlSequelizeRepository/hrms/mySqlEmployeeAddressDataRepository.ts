import { TMySqlEmployeeAddressDataRepoPort } from '@/application/port/mysql/hrms/mySqlEmployeeAddressDataRepoPort'
import { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'
import { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import { MState } from '@/infrastructure/orm/sqlize/models/MState'

export const mySqlEmployeeAddressDataRepository: TMySqlEmployeeAddressDataRepoPort = {
  assignEmployeeAttachment: AssignEmployeeAttachment,
  mCountries: MCountries,
  mState: MState,
}
