import type { CpAssessmentItem } from '@/infrastructure/orm/sqlize/models/CpAssessmentItem'
import type { CpBulkAction } from '@/infrastructure/orm/sqlize/models/CpBulkAction'
import type { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import type { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import type { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import type { CpSetting } from '@/infrastructure/orm/sqlize/models/CpSetting'

/** The tables the CompetencySetup use case reads and writes. */
export type TMySqlCompetencySetupDataRepoPort = {
  cpAssessmentItem: typeof CpAssessmentItem
  cpBulkAction: typeof CpBulkAction
  cpCategory: typeof CpCategory
  cpCompetency: typeof CpCompetency
  cpRoleCompetency: typeof CpRoleCompetency
  cpSetting: typeof CpSetting
}
