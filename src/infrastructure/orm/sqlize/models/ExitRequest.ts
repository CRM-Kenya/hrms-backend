import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { ExitRequestActivity } from './ExitRequestActivity'
import { ExitRequestChangeLog } from './ExitRequestChangeLog'
import { ExitRequestReason } from './ExitRequestReason'
import { HrBulkUploadLog } from './HrBulkUploadLog'
import { HrGeneratedLetter } from './HrGeneratedLetter'
import { HrPolicy } from './HrPolicy'
import { MSeparationMaster } from './MSeparationMaster'

/**
 * B206 - Exit Management
 * Exit request / recommendation raised by the exiting employee, line manager, HOD or admin; also holds uploaded exit history.
 */
@Table({
  tableName: 'exit_requests',
  timestamps: true,
  underscored: true,
})
export class ExitRequest extends CommonModel {
  /** Request reference */
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  /** Exiting employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Initiator */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  initiator_id: number

  /** Role of the initiator */
  @Column({ type: DataType.ENUM('employee', 'line_manager', 'hod', 'administrator'), allowNull: false, defaultValue: 'employee' })
  initiator_type: 'employee' | 'line_manager' | 'hod' | 'administrator'

  /** Exit mode (existing separation master) */
  @ForeignKey(() => MSeparationMaster)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_mode_id: number

  /** Exit policy applied */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Request date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  request_date: string

  /** Last day of work */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  last_working_day: string

  /** Notice period resolved from the policy pay group */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  notice_period_days: number | null

  /** Exit comment */
  @Column({ type: DataType.TEXT, allowNull: true })
  exit_comment: string | null

  /** Resignation letter typed in the text field (uploaded letter goes to assign_hr_attachment) */
  @Column({ type: DataType.TEXT('long'), allowNull: true })
  resignation_letter_text: string | null

  /** Free-text reason when employees may create their own reason */
  @Column({ type: DataType.STRING(255), allowNull: true })
  custom_reason: string | null

  /** Residential address confirmed on the "Check profile" step of the employee exit request */
  @Column({ type: DataType.TEXT, allowNull: true })
  contact_address: string | null

  /** Phone number confirmed on the exit request */
  @Column({ type: DataType.STRING(20), allowNull: true })
  contact_phone: string | null

  /** Personal (non-official) e-mail for contact after exit */
  @Column({ type: DataType.STRING(150), allowNull: true })
  contact_personal_email: string | null

  /** Request status */
  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled', 'ongoing', 'exited', 'reinstated'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'cancelled' | 'ongoing' | 'exited' | 'reinstated'

  /** Who cancelled */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  cancelled_by: number | null

  /** Cancellation time */
  @Column({ type: DataType.DATE, allowNull: true })
  cancelled_at: Date | null

  /** Time the employee was exited */
  @Column({ type: DataType.DATE, allowNull: true })
  exited_at: Date | null

  /** How the row was created (Upload exit = bulk_upload) */
  @Column({ type: DataType.ENUM('request', 'admin_exit', 'bulk_upload'), allowNull: false, defaultValue: 'request' })
  source: 'request' | 'admin_exit' | 'bulk_upload'

  /** Upload batch */
  @ForeignKey(() => HrBulkUploadLog)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  bulk_upload_id: number | null

  /** Certificate of service issued */
  @ForeignKey(() => HrGeneratedLetter)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  certificate_letter_id: number | null

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => Employee, 'initiator_id')
  initiator: Employee

  @BelongsTo(() => MSeparationMaster, 'exit_mode_id')
  exit_mode: MSeparationMaster

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Employee, 'cancelled_by')
  cancelled_by_ref: Employee

  @BelongsTo(() => HrBulkUploadLog, 'bulk_upload_id')
  bulk_upload: HrBulkUploadLog

  @BelongsTo(() => HrGeneratedLetter, 'certificate_letter_id')
  certificate_letter: HrGeneratedLetter

  @HasMany(() => ExitRequestReason, 'exit_request_id')
  exit_request_reasons: ExitRequestReason[]

  @HasMany(() => ExitRequestChangeLog, 'exit_request_id')
  exit_request_change_logs: ExitRequestChangeLog[]

  @HasMany(() => ExitRequestActivity, 'exit_request_id')
  exit_request_activities: ExitRequestActivity[]
}
