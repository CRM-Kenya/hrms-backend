import { TMySqlInventoryDataRepoPort } from '@/application/port/mysql/hrms/mySqlInventoryDataRepoPort'
import { AssignAssetTypeSupplier } from '@/infrastructure/orm/sqlize/models/AssignAssetTypeSupplier'
import { AssignScheduleInventory } from '@/infrastructure/orm/sqlize/models/AssignScheduleInventory'
import { Department } from '@/infrastructure/orm/sqlize/models/Department'
import { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import { InventoryAssetType } from '@/infrastructure/orm/sqlize/models/InventoryAssetType'
import { InventorySubAssetType } from '@/infrastructure/orm/sqlize/models/InventorySubAssetType'
import { InventorySupplier } from '@/infrastructure/orm/sqlize/models/InventorySupplier'
import { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import { ScheduleMaster } from '@/infrastructure/orm/sqlize/models/ScheduleMaster'

export const mySqlInventoryDataRepository: TMySqlInventoryDataRepoPort = {
  assignAssetTypeSupplier: AssignAssetTypeSupplier,
  assignScheduleInventory: AssignScheduleInventory,
  department: Department,
  employee: Employee,
  inventoryAssetType: InventoryAssetType,
  inventorySubAssetType: InventorySubAssetType,
  inventorySupplier: InventorySupplier,
  mOffices: MOffices,
  organization: Organization,
  scheduleMaster: ScheduleMaster,
}
