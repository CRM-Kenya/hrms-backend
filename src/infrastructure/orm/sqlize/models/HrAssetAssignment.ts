import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrAsset, TAssetCondition } from './HrAsset'

/** Asset Management: an asset issued to an employee, until it is returned */
@Table({ tableName: 'hr_asset_assignments', timestamps: true, underscored: true })
export class HrAssetAssignment extends CommonModel {
  @ForeignKey(() => HrAsset)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  asset_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.DATEONLY, allowNull: false })
  issued_on: string

  @Column({ type: DataType.DATEONLY, allowNull: true })
  expected_return_on: string | null

  @Column({ type: DataType.ENUM('new', 'good', 'fair', 'poor'), allowNull: false })
  issue_condition: TAssetCondition

  @Column({ type: DataType.STRING(500), allowNull: true })
  issue_notes: string | null

  @Column({ type: DataType.DATEONLY, allowNull: true })
  returned_on: string | null

  @Column({ type: DataType.ENUM('new', 'good', 'fair', 'poor'), allowNull: true })
  return_condition: TAssetCondition | null

  @Column({ type: DataType.STRING(500), allowNull: true })
  return_notes: string | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  returned_to: number | null

  @Column({ type: DataType.ENUM('issued', 'returned'), allowNull: false, defaultValue: 'issued' })
  status: 'issued' | 'returned'

  @BelongsTo(() => HrAsset, 'asset_id')
  asset: HrAsset
}
