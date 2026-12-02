import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { EmployeeConfirmation } from './EmployeeConfirmation'

/**
 * B205 - Onboarding and Confirmation
 * Confirmation Requests and Confirmation Extension Requests (one table, typed) routed through the common approval workflow.
 */
@Table({
  tableName: 'employee_confirmation_requests',
  timestamps: true,
  underscored: true,
})
export class EmployeeConfirmationRequest extends CommonModel {
  /** Confirmation record */
  @ForeignKey(() => EmployeeConfirmation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  confirmation_id: number

  /** Confirmation or extension request */
  @Column({ type: DataType.ENUM('confirmation', 'extension'), allowNull: false })
  request_type: 'confirmation' | 'extension'

  /** Requester */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  requested_by: number

  /** Extension length in months */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  extension_months: number | null

  /** Proposed confirmation / new due date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  proposed_date: string | null

  /** Remarks */
  @Column({ type: DataType.TEXT, allowNull: true })
  remarks: string | null

  /** Request status */
  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'cancelled'

  @BelongsTo(() => EmployeeConfirmation, 'confirmation_id')
  confirmation: EmployeeConfirmation

  @BelongsTo(() => Employee, 'requested_by')
  requested_by_ref: Employee
}
