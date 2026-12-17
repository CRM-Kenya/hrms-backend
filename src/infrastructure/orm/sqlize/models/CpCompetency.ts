import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_competencies', timestamps: true, underscored: true })
export class CpCompetency extends CommonModel {
  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string

  @Column({ type: DataType.INTEGER, allowNull: false })
  category_id: number

  @Column({ type: DataType.STRING(1000) })
  description?: string | null

  @Column({ type: DataType.DECIMAL(5, 2) })
  weight?: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
