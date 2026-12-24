import { TMySqlDisciplinaryMyDataRepoPort } from '@/application/port/mysql/hrms/mySqlDisciplinaryMyDataRepoPort'
import { DcAppeal } from '@/infrastructure/orm/sqlize/models/DcAppeal'
import { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import { DcCaseEmployee } from '@/infrastructure/orm/sqlize/models/DcCaseEmployee'
import { DcCaseNote } from '@/infrastructure/orm/sqlize/models/DcCaseNote'
import { DcQuery } from '@/infrastructure/orm/sqlize/models/DcQuery'
import { DcSanction } from '@/infrastructure/orm/sqlize/models/DcSanction'
import { DcSanctionType } from '@/infrastructure/orm/sqlize/models/DcSanctionType'

export const mySqlDisciplinaryMyDataRepository: TMySqlDisciplinaryMyDataRepoPort = {
  dcAppeal: DcAppeal,
  dcCase: DcCase,
  dcCaseEmployee: DcCaseEmployee,
  dcCaseNote: DcCaseNote,
  dcQuery: DcQuery,
  dcSanction: DcSanction,
  dcSanctionType: DcSanctionType,
}
