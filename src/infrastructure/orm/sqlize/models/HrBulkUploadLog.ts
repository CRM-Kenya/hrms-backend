import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, HasMany, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { EmployeeConfirmation } from './EmployeeConfirmation'
import { ExitRequest } from './ExitRequest'
import { LeaveDayAdjustment } from './LeaveDayAdjustment'
import { Module } from './Module'
import { OnboardingApplicant } from './OnboardingApplicant'
import { Organization } from './Organization'

/**
 * B106 - HRMS Settings
 * Audit of every CSV bulk upload (leave policies, leave history, additional leave days, exit history, applicants, confirmation details, exit reasons).
 */
@Table({
  tableName: 'hr_bulk_upload_logs',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrBulkUploadLog extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Module */
  @ForeignKey(() => Module)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  module_id: number

  /** e.g. leave_policy, leave_history, additional_leave_days, exit_history, applicants, confirmation_details */
  @Column({ type: DataType.STRING(50), allowNull: false })
  upload_type: string

  /** Company selected for the upload */
  @ForeignKey(() => Organization)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Uploaded file name */
  @Column({ type: DataType.STRING(255), allowNull: false })
  file_name: string

  /** Stored file path */
  @Column({ type: DataType.TEXT, allowNull: true })
  file_path: string | null

  /** Rows in file */
  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  total_rows: number

  /** Rows imported */
  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  success_rows: number

  /** Rows rejected */
  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  failed_rows: number

  /** Path of the validation error report */
  @Column({ type: DataType.TEXT, allowNull: true })
  error_file_path: string | null

  /** Upload status */
  @Column({ type: DataType.ENUM('uploaded', 'validated', 'processed', 'failed'), allowNull: false, defaultValue: 'uploaded' })
  status: 'uploaded' | 'validated' | 'processed' | 'failed'

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => Module, 'module_id')
  module: Module

  @BelongsTo(() => Organization, 'organization_id')
  organization: Organization

  @HasMany(() => LeaveDayAdjustment, 'bulk_upload_id')
  leave_day_adjustments: LeaveDayAdjustment[]

  @HasMany(() => ExitRequest, 'bulk_upload_id')
  exit_requests: ExitRequest[]

  @HasMany(() => OnboardingApplicant, 'bulk_upload_id')
  onboarding_applicants: OnboardingApplicant[]

  @HasMany(() => EmployeeConfirmation, 'bulk_upload_id')
  employee_confirmations: EmployeeConfirmation[]
}
