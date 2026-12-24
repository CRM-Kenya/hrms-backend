import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrAsset } from '@/infrastructure/orm/sqlize/models/HrAsset'
import type { HrAssetAssignment } from '@/infrastructure/orm/sqlize/models/HrAssetAssignment'
import type { HrAssetCategory } from '@/infrastructure/orm/sqlize/models/HrAssetCategory'

/** The tables the Asset use case reads and writes. */
export type TMySqlAssetDataRepoPort = {
  employee: typeof Employee
  hrAsset: typeof HrAsset
  hrAssetAssignment: typeof HrAssetAssignment
  hrAssetCategory: typeof HrAssetCategory
}
