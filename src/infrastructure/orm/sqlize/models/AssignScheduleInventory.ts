import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ScheduleMaster } from './ScheduleMaster'
import { InventoryAssetType } from './InventoryAssetType'
import { InventorySubAssetType } from './InventorySubAssetType'
import { InventorySupplier } from './InventorySupplier'
import { MOffices } from './MOffices'
import { Organization } from './Organization'
import { Employee } from './Employee'
import { Department } from './Department'
import { ScheduleInventoryReplacement } from './ScheduleInventoryReplacement'

@Table({
  tableName: 'assign_schedule_inventory',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class AssignScheduleInventory extends CommonModel {
  @ForeignKey(() => ScheduleMaster)
  @Column
  schedule_master_id: number

  @ForeignKey(() => InventoryAssetType)
  @Column
  inventory_asset_types_id: number

  @ForeignKey(() => InventorySubAssetType)
  @Column
  inventory_sub_asset_types_id: number

  @ForeignKey(() => InventorySupplier)
  @Column
  inventory_suppliers_id: number

  @Column
  equipment: string

  @Column
  serial_number: string

  @Column
  quantity: number

  @ForeignKey(() => MOffices)
  @Column
  m_offices_id: number

  @Column
  delivery_date: Date

  @ForeignKey(() => Employee)
  @Column
  employee_id: number

  @ForeignKey(() => Department)
  @Column
  m_department_id: number

  @ForeignKey(() => Organization)
  @Column({ allowNull: true })
  organization_id: number

  @Column
  monthlyrental: number

  @Column
  quarterly_rental: number

  @Column
  unit_price: number

  @Column({ defaultValue: 1 })
  is_active: number

  @BelongsTo(() => ScheduleMaster)
  scheduleMaster: ScheduleMaster

  @BelongsTo(() => InventoryAssetType)
  assetType: InventoryAssetType

  @BelongsTo(() => InventorySubAssetType)
  subAssetType: InventorySubAssetType

  @BelongsTo(() => InventorySupplier)
  supplier: InventorySupplier

  @BelongsTo(() => MOffices)
  office: MOffices

  @BelongsTo(() => Employee)
  employee: Employee

  @BelongsTo(() => Department)
  department: Department

  @BelongsTo(() => Organization)
  organization: Organization

  @HasMany(() => ScheduleInventoryReplacement)
  replacements: ScheduleInventoryReplacement[]
}
