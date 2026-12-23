import { TMySqlCompetencySetupDataRepoPort } from '@/application/port/mysql/hrms/mySqlCompetencySetupDataRepoPort'
import { CpAssessmentItem } from '@/infrastructure/orm/sqlize/models/CpAssessmentItem'
import { CpBulkAction } from '@/infrastructure/orm/sqlize/models/CpBulkAction'
import { CpCategory } from '@/infrastructure/orm/sqlize/models/CpCategory'
import { CpCompetency } from '@/infrastructure/orm/sqlize/models/CpCompetency'
import { CpRoleCompetency } from '@/infrastructure/orm/sqlize/models/CpRoleCompetency'
import { CpSetting } from '@/infrastructure/orm/sqlize/models/CpSetting'

export const mySqlCompetencySetupDataRepository: TMySqlCompetencySetupDataRepoPort = {
  cpAssessmentItem: CpAssessmentItem,
  cpBulkAction: CpBulkAction,
  cpCategory: CpCategory,
  cpCompetency: CpCompetency,
  cpRoleCompetency: CpRoleCompetency,
  cpSetting: CpSetting,
}
