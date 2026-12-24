import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** Asset Management: kind of company asset (laptop, phone, ...) */
@Table({ tableName: 'hr_asset_categories', timestamps: true, underscored: true })
export class HrAssetCategory extends CommonModel {
  /** the organization the record belongs to; empty = shared by every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
