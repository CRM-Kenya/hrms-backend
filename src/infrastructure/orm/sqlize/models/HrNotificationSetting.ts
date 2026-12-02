import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrPolicy } from './HrPolicy'
import { Module } from './Module'
import { NotificationTemplates } from './NotificationTemplates'

/**
 * B106 - HRMS Settings
 * Common notification configuration per module event (exit notification settings, leave resumption / commencement notifications, confirmation reminders ...). Recipients are stored in hr_audience_targets (purpose = recipient).
 */
@Table({
  tableName: 'hr_notification_settings',
  timestamps: true,
  underscored: true,
})
export class HrNotificationSetting extends CommonModel {
  /** Module the event belongs to */
  @ForeignKey(() => Module)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  module_id: number

  /** Set when the notification is configured per policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Event identifier, e.g. exit.application, exit.approval, exit.activities_completed, exit.last_pay_day, exit.admin_exit, leave.resumption, leave.commencement, confirmation.due_reminder */
  @Column({ type: DataType.STRING(100), allowNull: false })
  event_key: string

  /** Notification switched on */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_enabled: number

  /** Send e-mail */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  notify_via_email: number

  /** Create in-app notification */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  notify_in_app: number

  /** Days before/after the event date (e.g. "0 Day Before") */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  days_offset: number | null

  /** Direction of days_offset */
  @Column({ type: DataType.ENUM('before', 'on', 'after'), allowNull: true })
  offset_direction: 'before' | 'on' | 'after' | null

  /** Time of day to send (e.g. 12:00 AM) */
  @Column({ type: DataType.TIME, allowNull: true })
  send_time: string | null

  /** Message template (existing table) */
  @ForeignKey(() => NotificationTemplates)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  notification_template_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Module, 'module_id')
  module: Module

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => NotificationTemplates, 'notification_template_id')
  notification_template: NotificationTemplates
}
