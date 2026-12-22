import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ScheduleMaster } from './ScheduleMaster'
import { InventoryAssetType } from './InventoryAssetType'

@Table({
  tableName: 'schedule_summary',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class ScheduleSummary extends CommonModel {
  @ForeignKey(() => ScheduleMaster)
  @Column
  schedule_master_id: number

  @ForeignKey(() => InventoryAssetType)
  @Column
  inventory_asset_types_id: number

  @Column
  amt_recd_bank: number

  @Column
  primary_lease_start_date: Date

  @Column
  primary_lease_end_date: Date

  @Column
  secondary_lease_start_date: Date

  @Column
  secondary_lease_end_date: Date

  @Column
  invoice_interval: string

  @Column
  lease_period: number

  @Column({ defaultValue: 1 })
  is_active: number

  @BelongsTo(() => ScheduleMaster)
  scheduleMaster: ScheduleMaster

  @BelongsTo(() => InventoryAssetType)
  assetType: InventoryAssetType
}
