import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** Time Management: one attendance record per employee and day */
@Table({ tableName: 'hr_attendance', timestamps: true, underscored: true })
export class HrAttendance extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.DATEONLY, allowNull: false })
  work_date: string

  @Column({ type: DataType.DATE, allowNull: true })
  clock_in: Date | null

  @Column({ type: DataType.DATE, allowNull: true })
  clock_out: Date | null

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  worked_minutes: number

  @Column({ type: DataType.ENUM('on_time', 'late', 'absent'), allowNull: false, defaultValue: 'on_time' })
  status: 'on_time' | 'late' | 'absent'

  /** self = clocked by the employee, hr = recorded or corrected by HR */
  @Column({ type: DataType.ENUM('self', 'hr'), allowNull: false, defaultValue: 'self' })
  source: 'self' | 'hr'
}
