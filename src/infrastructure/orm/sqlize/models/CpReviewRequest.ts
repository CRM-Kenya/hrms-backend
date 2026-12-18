import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_review_requests', timestamps: true, underscored: true })
export class CpReviewRequest extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  employee_id: number

  @Column({ type: DataType.STRING(500) })
  note?: string | null

  @Column({ type: DataType.ENUM('pending', 'reviewed', 'declined'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'reviewed' | 'declined'

  @Column({ type: DataType.INTEGER })
  decided_by?: number | null

  @Column({ type: DataType.DATE })
  decided_at?: Date | null

  @Column({ type: DataType.STRING(500) })
  decision_note?: string | null

  @Column({ type: DataType.INTEGER })
  assessment_id?: number | null
}
