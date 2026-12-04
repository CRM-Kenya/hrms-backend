import { Column, DataType, Model, Table } from 'sequelize-typescript'

/** One row per reminder e-mail that was sent (or failed). The unique dedupe key stops the same mail going out twice. */
@Table({
  tableName: 'hr_expiry_reminder_logs',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrExpiryReminderLog extends Model {
  @Column({ type: DataType.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true })
  id: number

  /** hr_expiry_reminder_notifications.id */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  notification_id: number

  /** one_per_contract: c:<employee>:<end date>:<recipient>, summary: s:<send date>:<recipient> */
  @Column({ type: DataType.STRING(191), allowNull: false })
  dedupe_key: string

  @Column({ type: DataType.STRING(191), allowNull: false })
  recipient_email: string

  @Column({ type: DataType.STRING(255), allowNull: false })
  subject: string

  @Column({ type: DataType.ENUM('sent', 'failed'), allowNull: false })
  status: 'sent' | 'failed'

  @Column({ type: DataType.STRING(500), allowNull: true })
  error: string | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date
}
