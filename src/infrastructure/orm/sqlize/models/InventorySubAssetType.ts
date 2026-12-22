import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { InventoryAssetType } from './InventoryAssetType'

@Table({
  tableName: 'inventory_sub_asset_types',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class InventorySubAssetType extends CommonModel {
  @ForeignKey(() => InventoryAssetType)
  @Column
  asset_type_id: number

  @Column
  sub_asset_name: string

  @Column
  is_active: number

  @BelongsTo(() => InventoryAssetType)
  assetType: InventoryAssetType
}
