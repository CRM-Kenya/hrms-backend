import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Currency } from './Currency'
import { Employee } from './Employee'
import { HrGeneratedLetter } from './HrGeneratedLetter'
import { HrPolicy } from './HrPolicy'
import { RequisitionRequestEmployee } from './RequisitionRequestEmployee'
import { RequisitionTransaction } from './RequisitionTransaction'

/**
 * B203 - Requisition Management
 * Expense, overtime and service requests in one table (same policy + approval + status life-cycle).
 */
@Table({
  tableName: 'requisition_requests',
  timestamps: true,
  underscored: true,
})
export class RequisitionRequest extends CommonModel {
  /** Request reference */
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  /** Requisition type */
  @Column({ type: DataType.ENUM('expense', 'overtime', 'service'), allowNull: false })
  request_type: 'expense' | 'overtime' | 'service'

  /** Policy applied to */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Requesting employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Requested amount (expense / overtime) */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  amount: number | null

  /** Currency */
  @ForeignKey(() => Currency)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  currency_id: number | null

  /** Describe your request */
  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null

  /** Custom field values (Form field values) */
  @Column({ type: DataType.JSON, allowNull: true })
  form_values: Record<string, unknown> | unknown[] | null

  /** Supporting documents: [{ name, path }] (S3 keys) */
  @Column({ type: DataType.JSON, allowNull: true })
  attachments: { name: string; path: string }[] | null

  /** Date the request relates to (WFH / overtime date) */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  request_date: string | null

  /** [PENDING CONFIRMATION] Overtime hours (overtime request fields pending clarification) */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: true })
  overtime_hours: number | null

  /** Request status */
  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled', 'recalled', 'paid'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'cancelled' | 'recalled' | 'paid'

  /** Date raised */
  @Column({ type: DataType.DATE, allowNull: false })
  applied_at: Date

  /** Expense Recall Request state */
  @Column({ type: DataType.ENUM('none', 'requested', 'approved', 'declined'), allowNull: false, defaultValue: 'none' })
  recall_status: 'none' | 'requested' | 'approved' | 'declined'

  /** Reason for recall */
  @Column({ type: DataType.TEXT, allowNull: true })
  recall_reason: string | null

  /** Recall request time */
  @Column({ type: DataType.DATE, allowNull: true })
  recall_requested_at: Date | null

  /** First approver action (SLA response) */
  @Column({ type: DataType.DATE, allowNull: true })
  first_response_at: Date | null

  /** Completion time (SLA completion) */
  @Column({ type: DataType.DATE, allowNull: true })
  completed_at: Date | null

  /** Employee confirmed receipt of payment */
  @Column({ type: DataType.DATE, allowNull: true })
  receipt_confirmed_at: Date | null

  /** Signed copy / letter generated */
  @ForeignKey(() => HrGeneratedLetter)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  letter_id: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency

  @BelongsTo(() => HrGeneratedLetter, 'letter_id')
  letter: HrGeneratedLetter

  @HasMany(() => RequisitionRequestEmployee, 'requisition_request_id')
  requisition_request_employees: RequisitionRequestEmployee[]

  @HasMany(() => RequisitionTransaction, 'requisition_request_id')
  requisition_transactions: RequisitionTransaction[]
}
