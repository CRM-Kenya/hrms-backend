import type { DcAdmin } from '@/infrastructure/orm/sqlize/models/DcAdmin'
import type { DcAppeal } from '@/infrastructure/orm/sqlize/models/DcAppeal'
import type { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import type { DcCaseEmployee } from '@/infrastructure/orm/sqlize/models/DcCaseEmployee'
import type { DcCaseNote } from '@/infrastructure/orm/sqlize/models/DcCaseNote'
import type { DcMeeting } from '@/infrastructure/orm/sqlize/models/DcMeeting'
import type { DcOffence } from '@/infrastructure/orm/sqlize/models/DcOffence'
import type { DcQuery } from '@/infrastructure/orm/sqlize/models/DcQuery'
import type { DcSanction } from '@/infrastructure/orm/sqlize/models/DcSanction'
import type { DcSanctionType } from '@/infrastructure/orm/sqlize/models/DcSanctionType'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

/** The tables the DisciplinaryRecord use case reads and writes. */
export type TMySqlDisciplinaryRecordDataRepoPort = {
  dcAdmin: typeof DcAdmin
  dcAppeal: typeof DcAppeal
  dcCase: typeof DcCase
  dcCaseEmployee: typeof DcCaseEmployee
  dcCaseNote: typeof DcCaseNote
  dcMeeting: typeof DcMeeting
  dcOffence: typeof DcOffence
  dcQuery: typeof DcQuery
  dcSanction: typeof DcSanction
  dcSanctionType: typeof DcSanctionType
  employee: typeof Employee
}
