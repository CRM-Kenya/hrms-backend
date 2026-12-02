import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { HrPolicy } from './HrPolicy'
import { HrGeneratedLetter } from './HrGeneratedLetter'

@Table({
  tableName: 'emp_loans',
  timestamps: false,
})
export class EmpLoans extends CommonModel {
  @Column
  loans_type!: string

  @Column
  amount!: string

  @Column
  remarks!: string

  @Column
  effective_month!: string

  @Column
  effective_date!: string

  @Column
  remaining_amt!: string

  @Column
  remaining_installment!: string

  @Column
  requested_amount!: string

  @Column
  public is_active: number

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @BelongsTo(() => Employee)
  public employee: Employee

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Loan reference */
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  /** Loan policy (Type) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Payment (disbursement) date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  payment_date: string | null

  /** Monthly deduction */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  monthly_deduction: number | null

  /** Loan duration in months */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  tenure_months: number | null

  /** Interest charged */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  interest_amount: number | null

  /** Principal + interest */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  total_repayable: number | null

  /** Loan status (NULL on legacy rows) */
  @Column({ type: DataType.ENUM('pending', 'approved', 'offer_sent', 'booked', 'running', 'completed', 'liquidated', 'declined', 'cancelled'), allowNull: true })
  status: 'pending' | 'approved' | 'offer_sent' | 'booked' | 'running' | 'completed' | 'liquidated' | 'declined' | 'cancelled' | null

  /** CRMS reference code */
  @Column({ type: DataType.STRING(50), allowNull: true })
  crms_reference_code: string | null

  /** Loan offer letter */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  offer_letter_id: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => HrGeneratedLetter, 'offer_letter_id')
  offer_letter: HrGeneratedLetter
}
