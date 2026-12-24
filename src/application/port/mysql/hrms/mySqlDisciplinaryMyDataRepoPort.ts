import type { DcAppeal } from '@/infrastructure/orm/sqlize/models/DcAppeal'
import type { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import type { DcCaseEmployee } from '@/infrastructure/orm/sqlize/models/DcCaseEmployee'
import type { DcCaseNote } from '@/infrastructure/orm/sqlize/models/DcCaseNote'
import type { DcQuery } from '@/infrastructure/orm/sqlize/models/DcQuery'
import type { DcSanction } from '@/infrastructure/orm/sqlize/models/DcSanction'
import type { DcSanctionType } from '@/infrastructure/orm/sqlize/models/DcSanctionType'

/** The tables the DisciplinaryMy use case reads and writes. */
export type TMySqlDisciplinaryMyDataRepoPort = {
  dcAppeal: typeof DcAppeal
  dcCase: typeof DcCase
  dcCaseEmployee: typeof DcCaseEmployee
  dcCaseNote: typeof DcCaseNote
  dcQuery: typeof DcQuery
  dcSanction: typeof DcSanction
  dcSanctionType: typeof DcSanctionType
}
