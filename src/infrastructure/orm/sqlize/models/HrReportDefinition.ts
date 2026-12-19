import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** a saved (custom) report: which data object, which properties and filters */
@Table({ tableName: 'hr_report_definitions', timestamps: true, underscored: true })
export class HrReportDefinition extends CommonModel {
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  @Column({ type: DataType.STRING(500), allowNull: true })
  description: string | null

  @Column({ type: DataType.STRING(40), allowNull: false })
  module_key: string

  @Column({ type: DataType.STRING(60), allowNull: false })
  object_key: string

  @Column({ type: DataType.JSON, allowNull: false })
  config: { properties: string[]; filters?: { property: string; op: string; value?: string; value2?: string }[] }

  @Column({ type: DataType.INTEGER, allowNull: true })
  owner_id: number | null

  @Column({ type: DataType.JSON, allowNull: true })
  shared_with: number[] | null

  @Column({ type: DataType.ENUM('none', 'pending', 'approved', 'declined'), allowNull: false, defaultValue: 'none' })
  share_status: 'none' | 'pending' | 'approved' | 'declined'

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
