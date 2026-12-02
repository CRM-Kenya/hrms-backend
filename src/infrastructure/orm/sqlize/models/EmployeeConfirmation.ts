import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { EmployeeConfirmationRequest } from './EmployeeConfirmationRequest'
import { HrBulkUploadLog } from './HrBulkUploadLog'
import { HrGeneratedLetter } from './HrGeneratedLetter'
import { HrPolicy } from './HrPolicy'
import { OnboardingBatch } from './OnboardingBatch'

/**
 * B205 - Onboarding and Confirmation
 * Probation / confirmation record per employee (Ongoing Probation list, confirmation progress, uploaded confirmation details).
 */
@Table({
  tableName: 'employee_confirmations',
  timestamps: true,
  underscored: true,
})
export class EmployeeConfirmation extends CommonModel {
  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Confirmation policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Onboarding batch */
  @ForeignKey(() => OnboardingBatch)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  batch_id: number | null

  /** Probation start */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  probation_start_date: string

  /** Confirmation due date (start + policy duration) */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  due_date: string

  /** Due date after extension */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  extended_due_date: string | null

  /** Confirmation status */
  @Column({ type: DataType.ENUM('on_probation', 'pending_confirmation', 'confirmed', 'extended', 'not_confirmed'), allowNull: false, defaultValue: 'on_probation' })
  status: 'on_probation' | 'pending_confirmation' | 'confirmed' | 'extended' | 'not_confirmed'

  /** Date confirmed */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  confirmed_date: string | null

  /** Confirmation letter issued */
  @ForeignKey(() => HrGeneratedLetter)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  letter_id: number | null

  /** Set when loaded through "Upload Confirmation Details" */
  @ForeignKey(() => HrBulkUploadLog)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  bulk_upload_id: number | null

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => OnboardingBatch, 'batch_id')
  batch: OnboardingBatch

  @BelongsTo(() => HrGeneratedLetter, 'letter_id')
  letter: HrGeneratedLetter

  @BelongsTo(() => HrBulkUploadLog, 'bulk_upload_id')
  bulk_upload: HrBulkUploadLog

  @HasMany(() => EmployeeConfirmationRequest, 'confirmation_id')
  employee_confirmation_requests: EmployeeConfirmationRequest[]
}
