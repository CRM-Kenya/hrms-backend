import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_report_schedules', timestamps: true, underscored: true })
export class HrReportSchedule extends CommonModel {
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** a saved report id, or d:<object_key> for a default report */
  @Column({ type: DataType.STRING(40), allowNull: false })
  report_ref: string

  @Column({ type: DataType.STRING(150), allowNull: false })
  report_name: string

  @Column({ type: DataType.ENUM('once', 'daily', 'weekly', 'monthly'), allowNull: false, defaultValue: 'once' })
  frequency: 'once' | 'daily' | 'weekly' | 'monthly'

  @Column({ type: DataType.DATEONLY, allowNull: false })
  start_date: string

  @Column({ type: DataType.DATEONLY, allowNull: true })
  end_date: string | null

  @Column({ type: DataType.STRING(5), allowNull: false, defaultValue: '09:00' })
  run_time: string

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  share_report: number

  @Column({ type: DataType.JSON, allowNull: true })
  recipients: number[] | null

  @Column({ type: DataType.ENUM('active', 'cancelled'), allowNull: false, defaultValue: 'active' })
  status: 'active' | 'cancelled'
}
