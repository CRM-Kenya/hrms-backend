import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrLoanOfferTemplate } from './HrLoanOfferTemplate'
import { ApprovalWorkflow } from './ApprovalWorkflow'

export type TLoanAmountType = 'fixed' | 'percent_of_salary' | 'salary_multiple'

/** B201 Loan Management: a loan product (amount, interest, duration, who can apply, offer letter and approvals) */
@Table({ tableName: 'hr_loan_policies', timestamps: true, underscored: true })
export class HrLoanPolicy extends CommonModel {
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null

  /** employees.emp_doc_sponsor_id; empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.ENUM('fixed', 'percent_of_salary', 'salary_multiple'), allowNull: false, defaultValue: 'fixed' })
  amount_type: TLoanAmountType

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  amount: number

  @Column({ type: DataType.ENUM('none', 'flat', 'reducing'), allowNull: false, defaultValue: 'none' })
  interest_type: 'none' | 'flat' | 'reducing'

  /** percent a year */
  @Column({ type: DataType.DECIMAL(8, 2), allowNull: false, defaultValue: 0 })
  interest_value: number

  @Column({ type: DataType.ENUM('none', 'fixed', 'maximum'), allowNull: false, defaultValue: 'none' })
  duration_type: 'none' | 'fixed' | 'maximum'

  @Column({ type: DataType.SMALLINT.UNSIGNED, allowNull: true })
  duration_months: number | null

  @Column({ type: DataType.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 })
  guarantor_count: number

  /** the monthly deduction may not pass one third of this pay (Kenya: the one-third rule); none = not checked */
  @Column({ type: DataType.ENUM('none', 'monthly_net', 'monthly_gross'), allowNull: false, defaultValue: 'monthly_net' })
  repayment_mode: 'none' | 'monthly_net' | 'monthly_gross'

  @Column({ type: DataType.ENUM('payroll', 'off_payroll'), allowNull: false, defaultValue: 'payroll' })
  repayment_medium: 'payroll' | 'off_payroll'

  @Column({ type: DataType.ENUM('confirmed', 'unconfirmed', 'all'), allowNull: false, defaultValue: 'confirmed' })
  eligibility: 'confirmed' | 'unconfirmed' | 'all'

  @Column({ type: DataType.STRING(50), allowNull: true })
  ledger_code: string | null

  /** approved loans reach payroll for the month when approved by this day */
  @Column({ type: DataType.TINYINT.UNSIGNED, allowNull: true })
  cut_off_day: number | null

  @Column({ type: DataType.TINYINT.UNSIGNED, allowNull: true })
  payroll_batch: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  can_liquidate: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_concurrent: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  apply_all_designations: number

  /** designations (paygrades) allowed when not all */
  @Column({ type: DataType.JSON, allowNull: true })
  designation_ids: number[] | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  require_offer_letter: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  offer_template_id: number | null

  /** approvals of the loan request (level one) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  request_workflow_id: number | null

  /** approvals of the booking after the offer is accepted */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  booking_workflow_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => HrLoanOfferTemplate, { foreignKey: 'offer_template_id', constraints: false })
  offer_template: HrLoanOfferTemplate

  @BelongsTo(() => ApprovalWorkflow, { foreignKey: 'request_workflow_id', constraints: false })
  request_workflow: ApprovalWorkflow

  @BelongsTo(() => ApprovalWorkflow, { foreignKey: 'booking_workflow_id', constraints: false })
  booking_workflow: ApprovalWorkflow
}
