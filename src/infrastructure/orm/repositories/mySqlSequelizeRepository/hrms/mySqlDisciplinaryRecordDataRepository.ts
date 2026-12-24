import { TMySqlDisciplinaryRecordDataRepoPort } from '@/application/port/mysql/hrms/mySqlDisciplinaryRecordDataRepoPort'
import { DcAdmin } from '@/infrastructure/orm/sqlize/models/DcAdmin'
import { DcAppeal } from '@/infrastructure/orm/sqlize/models/DcAppeal'
import { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import { DcCaseEmployee } from '@/infrastructure/orm/sqlize/models/DcCaseEmployee'
import { DcCaseNote } from '@/infrastructure/orm/sqlize/models/DcCaseNote'
import { DcMeeting } from '@/infrastructure/orm/sqlize/models/DcMeeting'
import { DcOffence } from '@/infrastructure/orm/sqlize/models/DcOffence'
import { DcQuery } from '@/infrastructure/orm/sqlize/models/DcQuery'
import { DcSanction } from '@/infrastructure/orm/sqlize/models/DcSanction'
import { DcSanctionType } from '@/infrastructure/orm/sqlize/models/DcSanctionType'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'

export const mySqlDisciplinaryRecordDataRepository: TMySqlDisciplinaryRecordDataRepoPort = {
  dcAdmin: DcAdmin,
  dcAppeal: DcAppeal,
  dcCase: DcCase,
  dcCaseEmployee: DcCaseEmployee,
  dcCaseNote: DcCaseNote,
  dcMeeting: DcMeeting,
  dcOffence: DcOffence,
  dcQuery: DcQuery,
  dcSanction: DcSanction,
  dcSanctionType: DcSanctionType,
  employee: Employee,
}
