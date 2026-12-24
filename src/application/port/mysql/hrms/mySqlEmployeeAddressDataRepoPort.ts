import type { AssignEmployeeAttachment } from '@/infrastructure/orm/sqlize/models/AssignEmployeeAttachment'
import type { MCountries } from '@/infrastructure/orm/sqlize/models/MCountries'
import type { MState } from '@/infrastructure/orm/sqlize/models/MState'

/** The tables the EmployeeAddress use case reads and writes. */
export type TMySqlEmployeeAddressDataRepoPort = {
  assignEmployeeAttachment: typeof AssignEmployeeAttachment
  mCountries: typeof MCountries
  mState: typeof MState
}
