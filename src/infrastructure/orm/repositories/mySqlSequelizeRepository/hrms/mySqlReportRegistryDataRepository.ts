import { TMySqlReportRegistryDataRepoPort } from '@/application/port/mysql/hrms/mySqlReportRegistryDataRepoPort'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Designation } from '@/infrastructure/orm/sqlize/models/Designation'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { HrAsset } from '@/infrastructure/orm/sqlize/models/HrAsset'
import { HrAssetAssignment } from '@/infrastructure/orm/sqlize/models/HrAssetAssignment'
import { HrAssetCategory } from '@/infrastructure/orm/sqlize/models/HrAssetCategory'
import { PfCycle } from '@/infrastructure/orm/sqlize/models/PfCycle'

export const mySqlReportRegistryDataRepository: TMySqlReportRegistryDataRepoPort = {
  department: Department,
  designation: Designation,
  employee: Employee,
  hrAsset: HrAsset,
  hrAssetAssignment: HrAssetAssignment,
  hrAssetCategory: HrAssetCategory,
  pfCycle: PfCycle,
}
