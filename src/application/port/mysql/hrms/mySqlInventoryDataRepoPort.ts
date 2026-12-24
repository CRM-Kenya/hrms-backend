import type { AssignAssetTypeSupplier } from '@/infrastructure/orm/sqlize/models/AssignAssetTypeSupplier'
import type { AssignScheduleInventory } from '@/infrastructure/orm/sqlize/models/AssignScheduleInventory'
import type { Department } from '@/infrastructure/orm/sqlize/models/Department'
import type { Employee } from '@/infrastructure/orm/sqlize/models/Employee'
import type { InventoryAssetType } from '@/infrastructure/orm/sqlize/models/InventoryAssetType'
import type { InventorySubAssetType } from '@/infrastructure/orm/sqlize/models/InventorySubAssetType'
import type { InventorySupplier } from '@/infrastructure/orm/sqlize/models/InventorySupplier'
import type { MOffices } from '@/infrastructure/orm/sqlize/models/MOffices'
import type { Organization } from '@/infrastructure/orm/sqlize/models/Organization'
import type { ScheduleMaster } from '@/infrastructure/orm/sqlize/models/ScheduleMaster'

/** The tables the Inventory use case reads and writes. */
export type TMySqlInventoryDataRepoPort = {
  assignAssetTypeSupplier: typeof AssignAssetTypeSupplier
  assignScheduleInventory: typeof AssignScheduleInventory
  department: typeof Department
  employee: typeof Employee
  inventoryAssetType: typeof InventoryAssetType
  inventorySubAssetType: typeof InventorySubAssetType
  inventorySupplier: typeof InventorySupplier
  mOffices: typeof MOffices
  organization: typeof Organization
  scheduleMaster: typeof ScheduleMaster
}
