import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrLoanPolicy } from './HrLoanPolicy'
import { Employee } from './Employee'

export type TLoanStatus = 'pending' | 'approved' | 'declined' | 'cancelled' | 'booked' | 'completed'
export type TLoanOfferStatus = 'none' | 'pending' | 'sent' | 'accepted' | 'declined' | 'expired'

/** B201 Loan Management: one loan an employee asks for; after approval it gets an offer letter, then it is booked into payroll */
@Table({ tableName: 'hr_loan_requests', timestamps: true, underscored: true })
export class HrLoanRequest extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** the employee's organization when the loan was asked */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false })
  amount: number

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  interest_amount: number

  @Column({ type: DataType.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 1 })
  duration_months: number

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  monthly_deduction: number

  @Column({ type: DataType.DATEONLY, allowNull: true })
  start_month: string | null

  @Column({ type: DataType.DATEONLY, allowNull: true })
  payment_date: string | null

  @Column({ type: DataType.TEXT, allowNull: true })
  reason: string | null

  /** employee ids of the guarantors the employee named */
  @Column({ type: DataType.JSON, allowNull: true })
  guarantor_ids: number[] | null

  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled', 'booked', 'completed'), allowNull: false, defaultValue: 'pending' })
  status: TLoanStatus

  @Column({ type: DataType.ENUM('none', 'pending', 'sent', 'accepted', 'declined', 'expired'), allowNull: false, defaultValue: 'none' })
  offer_status: TLoanOfferStatus

  @Column({ type: DataType.DATE, allowNull: true })
  offer_sent_at: Date | null

  @Column({ type: DataType.DATE, allowNull: true })
  offer_responded_at: Date | null

  /** the booking waits for its approvers ('pending'), or they declined it and HR can book again */
  @Column({ type: DataType.ENUM('none', 'pending', 'declined'), allowNull: false, defaultValue: 'none' })
  booking_status: 'none' | 'pending' | 'declined'

  @Column({ type: DataType.DATE, allowNull: true })
  booked_at: Date | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  booked_by: number | null

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  outstanding_balance: number

  /** early settlement: when HR settled the rest of the loan, the lump sum and who did it */
  @Column({ type: DataType.DATE, allowNull: true })
  liquidated_at: Date | null

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: true })
  liquidation_amount: number | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  liquidated_by: number | null

  @BelongsTo(() => HrLoanPolicy, { foreignKey: 'policy_id', constraints: false })
  policy: HrLoanPolicy

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', constraints: false })
  employee: Employee
}
