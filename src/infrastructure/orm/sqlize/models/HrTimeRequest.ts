import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** Self Service > Time Management > Requests: running late or time away, decided by the direct supervisor */
@Table({ tableName: 'hr_time_requests', timestamps: true, underscored: true })
export class HrTimeRequest extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** direct supervisor when the request was sent */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  approver_id: number

  @Column({ type: DataType.ENUM('lateness', 'absence'), allowNull: false })
  request_type: 'lateness' | 'absence'

  @Column({ type: DataType.DATEONLY, allowNull: false })
  request_date: string

  /** expected arrival, lateness only (HH:mm:ss) */
  @Column({ type: DataType.TIME, allowNull: true })
  expected_time: string | null

  @Column({ type: DataType.STRING(500), allowNull: false })
  reason: string

  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'withdrawn'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'withdrawn'

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  decided_by: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  decided_at: Date | null

  @Column({ type: DataType.STRING(500), allowNull: true })
  decision_comment: string | null
}
