import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** Time Management: a shift pattern (name, start and end time, how late is still on time) */
@Table({ tableName: 'hr_shifts', timestamps: true, underscored: true })
export class HrShift extends CommonModel {
  /** the organization the record belongs to; empty = shared by every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string

  /** HH:mm:ss */
  @Column({ type: DataType.TIME, allowNull: false })
  start_time: string

  @Column({ type: DataType.TIME, allowNull: false })
  end_time: string

  /** minutes after the start time that still count as on time */
  @Column({ type: DataType.SMALLINT, allowNull: false, defaultValue: 0 })
  grace_minutes: number

  @Column({ type: DataType.STRING(150), allowNull: true })
  location: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
