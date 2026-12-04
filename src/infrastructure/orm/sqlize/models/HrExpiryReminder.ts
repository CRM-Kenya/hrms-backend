import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrExpiryReminderNotification } from './HrExpiryReminderNotification'

/** HRIS > Employee Settings > Expiry Reminders: who is told, and when, before contracts of a type expire. */
@Table({
  tableName: 'hr_expiry_reminders',
  timestamps: true,
  underscored: true,
})
export class HrExpiryReminder extends CommonModel {
  @Column({ type: DataType.STRING(191), allowNull: false })
  title: string

  @Column({ type: DataType.STRING(255), allowNull: true })
  description: string | null

  /** hr_contract_types.id (only types with an end date) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  contract_type_id: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => HrExpiryReminderNotification, { foreignKey: 'reminder_id', as: 'notifications' })
  notifications: HrExpiryReminderNotification[]
}
