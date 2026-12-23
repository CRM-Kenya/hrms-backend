import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { HrAsset } from '@/infrastructure/orm/sqlize/models/HrAsset'
import type { HrAssetAssignment } from '@/infrastructure/orm/sqlize/models/HrAssetAssignment'
import type { HrAssetCategory } from '@/infrastructure/orm/sqlize/models/HrAssetCategory'
import type { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'

/** The tables the ReportRegistry use case reads and writes. */
export type TMySqlReportRegistryDataRepoPort = {
  department: typeof Department
  designation: typeof Designation
  employee: typeof Employee
  hrAsset: typeof HrAsset
  hrAssetAssignment: typeof HrAssetAssignment
  hrAssetCategory: typeof HrAssetCategory
  pfCycle: typeof PfCycle
}
