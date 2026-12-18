import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_categories', timestamps: true, underscored: true })
export class CpCategory extends CommonModel {
  @Column({ type: DataType.STRING(120), allowNull: false })
  title: string

  @Column({ type: DataType.STRING(1000), allowNull: false })
  description: string

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
