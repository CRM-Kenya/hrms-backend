import { TMySqlDisciplinarySetupDataRepoPort } from '@/application/port/mysql/hrms/mySqlDisciplinarySetupDataRepoPort'
import { DcAdmin } from '@/infrastructure/orm/sqlize/models/DcAdmin'
import { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import { DcLetterTemplate } from '@/infrastructure/orm/sqlize/models/DcLetterTemplate'
import { DcOffence } from '@/infrastructure/orm/sqlize/models/DcOffence'
import { DcOffenceCategory } from '@/infrastructure/orm/sqlize/models/DcOffenceCategory'
import { DcSanction } from '@/infrastructure/orm/sqlize/models/DcSanction'
import { DcSanctionType } from '@/infrastructure/orm/sqlize/models/DcSanctionType'
import { DcSetting } from '@/infrastructure/orm/sqlize/models/DcSetting'
import { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'

export const mySqlDisciplinarySetupDataRepository: TMySqlDisciplinarySetupDataRepoPort = {
  dcAdmin: DcAdmin,
  dcCase: DcCase,
  dcLetterTemplate: DcLetterTemplate,
  dcOffence: DcOffence,
  dcOffenceCategory: DcOffenceCategory,
  dcSanction: DcSanction,
  dcSanctionType: DcSanctionType,
  dcSetting: DcSetting,
  mHrmsRoles: MHrmsRoles,
}
