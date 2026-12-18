import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_assessments', timestamps: true, underscored: true })
export class CpAssessment extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  employee_id: number

  @Column({ type: DataType.DATEONLY, allowNull: false })
  due_date: string

  @Column({ type: DataType.STRING(500) })
  note?: string | null

  @Column({ type: DataType.ENUM('pending', 'completed', 'cancelled'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'completed' | 'cancelled'

  @Column({ type: DataType.INTEGER })
  review_request_id?: number | null

  @Column({ type: DataType.DECIMAL(5, 2) })
  final_score?: number | null

  @Column({ type: DataType.DATE })
  completed_at?: Date | null

  @Column({ type: DataType.INTEGER })
  completed_by?: number | null
}
