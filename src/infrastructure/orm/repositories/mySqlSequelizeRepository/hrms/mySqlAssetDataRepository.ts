import { TMySqlAssetDataRepoPort } from '@/application/port/mysql/hrms/mySqlAssetDataRepoPort'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrAsset } from '@/infrastructure/orm/sqlize/models/HrAsset'
import { HrAssetAssignment } from '@/infrastructure/orm/sqlize/models/HrAssetAssignment'
import { HrAssetCategory } from '@/infrastructure/orm/sqlize/models/HrAssetCategory'

export const mySqlAssetDataRepository: TMySqlAssetDataRepoPort = {
  employee: Employee,
  hrAsset: HrAsset,
  hrAssetAssignment: HrAssetAssignment,
  hrAssetCategory: HrAssetCategory,
}
