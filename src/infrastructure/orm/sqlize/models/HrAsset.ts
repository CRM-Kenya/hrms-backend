import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrAssetCategory } from './HrAssetCategory'

export type TAssetStatus = 'available' | 'issued' | 'under_repair' | 'retired'
export type TAssetCondition = 'new' | 'good' | 'fair' | 'poor'

/** Asset Management: one company asset */
@Table({ tableName: 'hr_assets', timestamps: true, underscored: true })
export class HrAsset extends CommonModel {
  /** the organization the record belongs to; empty = shared by every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(60), allowNull: false })
  asset_tag: string

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  @ForeignKey(() => HrAssetCategory)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  category_id: number

  @Column({ type: DataType.STRING(100), allowNull: true })
  serial_number: string | null

  @Column({ type: DataType.DATEONLY, allowNull: true })
  purchase_date: string | null

  @Column({ type: DataType.DECIMAL(14, 2), allowNull: true })
  purchase_cost: number | null

  @Column({ type: DataType.ENUM('new', 'good', 'fair', 'poor'), allowNull: false, defaultValue: 'good' })
  condition: TAssetCondition

  @Column({ type: DataType.ENUM('available', 'issued', 'under_repair', 'retired'), allowNull: false, defaultValue: 'available' })
  status: TAssetStatus

  @Column({ type: DataType.STRING(500), allowNull: true })
  notes: string | null

  @BelongsTo(() => HrAssetCategory, 'category_id')
  category: HrAssetCategory
}
