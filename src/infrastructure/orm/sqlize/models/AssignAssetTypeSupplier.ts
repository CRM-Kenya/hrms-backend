import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { InventoryAssetType } from './InventoryAssetType'
import { InventorySupplier } from './InventorySupplier'

@Table({
  tableName: 'assign_asset_type_supplier',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class AssignAssetTypeSupplier extends CommonModel {
  @ForeignKey(() => InventoryAssetType)
  @Column
  asset_types_id: number

  @ForeignKey(() => InventorySupplier)
  @Column
  suppliers_id: number

  @Column({ defaultValue: 1 })
  is_active: number

  @BelongsTo(() => InventoryAssetType)
  assetType: InventoryAssetType

  @BelongsTo(() => InventorySupplier)
  supplier: InventorySupplier
}
