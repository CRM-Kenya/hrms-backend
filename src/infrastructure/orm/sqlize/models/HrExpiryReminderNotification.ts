import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** One "who gets notified" block of an expiry reminder. */
@Table({
  tableName: 'hr_expiry_reminder_notifications',
  timestamps: true,
  underscored: true,
})
export class HrExpiryReminderNotification extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  reminder_id: number

  @Column({ type: DataType.ENUM('admin', 'reporting_line', 'employee'), allowNull: false })
  notify_type: 'admin' | 'reporting_line' | 'employee'

  /** Which manager above the employee, only for notify_type = reporting_line */
  @Column({ type: DataType.ENUM('first', 'second', 'third'), allowNull: true })
  reporting_line: 'first' | 'second' | 'third' | null

  @Column({ type: DataType.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 30 })
  days_before: number

  /** HH:mm */
  @Column({ type: DataType.STRING(5), allowNull: false, defaultValue: '09:00' })
  time_of_day: string

  @Column({ type: DataType.ENUM('one_per_contract', 'summary'), allowNull: false, defaultValue: 'one_per_contract' })
  format: 'one_per_contract' | 'summary'
}
