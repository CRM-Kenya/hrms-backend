import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalWorkflow } from './ApprovalWorkflow'
import { HrPolicy } from './HrPolicy'
import { Template } from './Template'

/**
 * B201 - Loan Management
 * Loan-policy attributes. 1:1 with hr_policies where policy_type = loan (hr_policies.approval_workflow_id = Loan Request Approvals - Level One).
 */
@Table({
  tableName: 'hr_loan_policy_details',
  timestamps: true,
  underscored: true,
})
export class HrLoanPolicyDetail extends CommonModel {
  /** Policy header */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Loan Amount Type */
  @Column({ type: DataType.ENUM('fixed', 'range', 'percentage_of_net', 'percentage_of_gross'), allowNull: false })
  amount_type: 'fixed' | 'range' | 'percentage_of_net' | 'percentage_of_gross'

  /** Fixed amount */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  fixed_amount: number | null

  /** Range from */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  min_amount: number | null

  /** Range to */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  max_amount: number | null

  /** Percentage of net / gross */
  @Column({ type: DataType.DECIMAL(5,2), allowNull: true })
  amount_percentage: number | null

  /** Loan Interest Type */
  @Column({ type: DataType.ENUM('none', 'flat_amount', 'flat_percentage'), allowNull: false, defaultValue: 'none' })
  interest_type: 'none' | 'flat_amount' | 'flat_percentage'

  /** Interest Value */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  interest_value: number | null

  /** Loan Duration */
  @Column({ type: DataType.ENUM('fixed', 'range', 'band'), allowNull: false })
  duration_type: 'fixed' | 'range' | 'band'

  /** Fixed / band value (months) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  duration_value: number | null

  /** Range from (months) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  duration_min: number | null

  /** Range to (months) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  duration_max: number | null

  /** Guarantors */
  @Column({ type: DataType.ENUM('none', 'fixed'), allowNull: false, defaultValue: 'none' })
  guarantor_type: 'none' | 'fixed'

  /** Number of guarantors when fixed */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  guarantor_count: number | null

  /** Loan Repayment Mode */
  @Column({ type: DataType.ENUM('monthly_net', 'monthly_gross'), allowNull: false })
  repayment_mode: 'monthly_net' | 'monthly_gross'

  /** Loan Repayment Medium */
  @Column({ type: DataType.ENUM('payroll', 'outside_system'), allowNull: false, defaultValue: 'payroll' })
  repayment_medium: 'payroll' | 'outside_system'

  /** Who can apply for loan (staff) */
  @Column({ type: DataType.STRING(30), allowNull: true })
  applicant_category: string | null

  /** Ledger code */
  @Column({ type: DataType.STRING(50), allowNull: true })
  ledger_code: string | null

  /** Cut off day of month */
  @Column({ type: DataType.TINYINT, allowNull: true })
  cut_off_day: number | null

  /** Payroll batch */
  @Column({ type: DataType.STRING(50), allowNull: true })
  payroll_batch: string | null

  /** Can liquidate */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  can_liquidate: number

  /** Can run concurrent loans */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  can_run_concurrent: number

  /** CRMS Reference Code required */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  crms_reference_required: number

  /** [PENDING CONFIRMATION] Require BVN from applicants (relevance for Kenya pending clarification) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  bvn_required_applicant: number

  /** [PENDING CONFIRMATION] Require BVN from guarantors (pending clarification) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  bvn_required_guarantor: number

  /** Require loan offer letter process */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  require_offer_letter: number

  /** Loan Offer Template */
  @ForeignKey(() => Template)
  @Column({ type: DataType.INTEGER, allowNull: true })
  loan_offer_template_id: number | null

  /** Loan Booking approval (after offer acceptance) */
  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  booking_approval_workflow_id: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Template, 'loan_offer_template_id')
  loan_offer_template: Template

  @BelongsTo(() => ApprovalWorkflow, 'booking_approval_workflow_id')
  booking_approval_workflow: ApprovalWorkflow
}
