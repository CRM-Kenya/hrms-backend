import type { DcAdmin } from '@/infrastructure/orm/sqlize/models/DcAdmin'
import type { DcCase } from '@/infrastructure/orm/sqlize/models/DcCase'
import type { DcLetterTemplate } from '@/infrastructure/orm/sqlize/models/DcLetterTemplate'
import type { DcOffence } from '@/infrastructure/orm/sqlize/models/DcOffence'
import type { DcOffenceCategory } from '@/infrastructure/orm/sqlize/models/DcOffenceCategory'
import type { DcSanction } from '@/infrastructure/orm/sqlize/models/DcSanction'
import type { DcSanctionType } from '@/infrastructure/orm/sqlize/models/DcSanctionType'
import type { DcSetting } from '@/infrastructure/orm/sqlize/models/DcSetting'
import type { MHrmsRoles } from '@/infrastructure/orm/sqlize/models/MHrmsRoles'

/** The tables the DisciplinarySetup use case reads and writes. */
export type TMySqlDisciplinarySetupDataRepoPort = {
  dcAdmin: typeof DcAdmin
  dcCase: typeof DcCase
  dcLetterTemplate: typeof DcLetterTemplate
  dcOffence: typeof DcOffence
  dcOffenceCategory: typeof DcOffenceCategory
  dcSanction: typeof DcSanction
  dcSanctionType: typeof DcSanctionType
  dcSetting: typeof DcSetting
  mHrmsRoles: typeof MHrmsRoles
}
