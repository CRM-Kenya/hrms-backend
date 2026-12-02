import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrBulkUploadLog } from './HrBulkUploadLog'
import { LeaveDayAdjustmentEmployee } from './LeaveDayAdjustmentEmployee'
import { LeaveDayAdjustmentPolicy } from './LeaveDayAdjustmentPolicy'

/**
 * B107 - Leave Management
 * Header for admin leave-day actions: Reserved Leave Days, Additional Leave Days and Blocked Leave Days share the same form shape, so one table with a type column is used.
 */
@Table({
  tableName: 'leave_day_adjustments',
  timestamps: true,
  underscored: true,
})
export class LeaveDayAdjustment extends CommonModel {
  /** Which screen created the row */
  @Column({ type: DataType.ENUM('reserved', 'additional', 'blocked'), allowNull: false })
  adjustment_type: 'reserved' | 'additional' | 'blocked'

  /** [PENDING CONFIRMATION] Select mode to add / block leave days (exact mode list pending clarification) */
  @Column({ type: DataType.ENUM('all', 'department', 'employee', 'bulk_upload'), allowNull: false, defaultValue: 'employee' })
  target_mode: 'all' | 'department' | 'employee' | 'bulk_upload'

  /** Leave year (NULL when recurrent) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  year: number | null

  /** Year = Recurrent */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_recurrent: number

  /** Total number of days (may be negative for reconciliation) */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false })
  total_days: number

  /** Blocked days: start date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  start_date: string | null

  /** Blocked days: end date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  end_date: string | null

  /** Remarks */
  @Column({ type: DataType.TEXT, allowNull: true })
  remarks: string | null

  /** Notify employees */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  notify_employees: number

  /** Additional days: enable rollover */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  enable_rollover: number

  /** Set when created by "Bulk upload additional days" */
  @ForeignKey(() => HrBulkUploadLog)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  bulk_upload_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => HrBulkUploadLog, 'bulk_upload_id')
  bulk_upload: HrBulkUploadLog

  @HasMany(() => LeaveDayAdjustmentPolicy, 'adjustment_id')
  leave_day_adjustment_policies: LeaveDayAdjustmentPolicy[]

  @HasMany(() => LeaveDayAdjustmentEmployee, 'adjustment_id')
  leave_day_adjustment_employees: LeaveDayAdjustmentEmployee[]
}
