import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { InventorySubAssetType } from './InventorySubAssetType'

@Table({
  tableName: 'inventory_asset_types',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class InventoryAssetType extends CommonModel {
  @Column
  asset_name: string

  @Column
  code: string

  @Column
  description: string

  @Column
  is_active: number

  @HasMany(() => InventorySubAssetType, { foreignKey: 'asset_type_id' })
  subAssetTypes: InventorySubAssetType[]
}
