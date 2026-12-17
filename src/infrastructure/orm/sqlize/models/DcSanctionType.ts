import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_sanction_types', timestamps: true, underscored: true })
export class DcSanctionType extends CommonModel {
  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string

  @Column({ type: DataType.STRING(500), allowNull: true })
  description: string | null

  @Column({ type: DataType.JSON, allowNull: true })
  affected_modules: any

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
