import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrPolicy } from './HrPolicy'
import { MLeaveRequestType } from './MLeaveRequestType'

/**
 * B107 - Leave Management
 * Leave-specific attributes of a policy (Create Leave Policy > Information + Approval steps). 1:1 with hr_policies where policy_type = leave; linked to the existing leave type master so existing leave_request rows keep working.
 */
@Table({
  tableName: 'hr_leave_policy_details',
  timestamps: true,
  underscored: true,
})
export class HrLeavePolicyDetail extends CommonModel {
  /** Policy header */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Existing leave type represented by this policy (Annual, Sick ...) */
  @ForeignKey(() => MLeaveRequestType)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  leave_type_id: number

  /** Leave Payment Method toggle */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  payment_method_enabled: number

  /** Direct Leave-Payroll Integration / Leave via Time Tracking to Payroll */
  @Column({ type: DataType.ENUM('direct_payroll', 'time_tracking'), allowNull: true })
  payment_integration: 'direct_payroll' | 'time_tracking' | null

  /** [PENDING CONFIRMATION] Pay option, e.g. Full Pay (other options pending clarification) */
  @Column({ type: DataType.STRING(30), allowNull: true })
  pay_type: string | null

  /** Set when "Is this policy dependent on other policy?" = Yes */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  dependent_policy_id: number | null

  /** Add Length of Service Eligibility */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  has_los_eligibility: number

  /** Employees who has spent: Equal and Above / Below */
  @Column({ type: DataType.ENUM('equal_and_above', 'below'), allowNull: true })
  los_operator: 'equal_and_above' | 'below' | null

  /** Length of service in months */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  los_months: number | null

  /** Splittable: allow application to span two years */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_span_two_years: number

  /** Prorated: how to prorate */
  @Column({ type: DataType.ENUM('employment_date', 'contract_start_date', 'confirmation_date'), allowNull: true })
  prorate_basis: 'employment_date' | 'contract_start_date' | 'confirmation_date' | null

  /** Accrued: can apply for more days than accrued */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_apply_beyond_accrued: number

  /** Accrued: can apply in hours */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_apply_in_hours: number

  /** Accrual option (HRMS.xlsx: "options of daily/monthly/annual accruals") */
  @Column({ type: DataType.ENUM('daily', 'monthly', 'annual'), allowNull: true })
  accrual_frequency: 'daily' | 'monthly' | 'annual' | null

  /** Limit monthly/yearly application for this leave */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  limit_applications: number

  /** [PENDING CONFIRMATION] Limit period (detail fields pending clarification) */
  @Column({ type: DataType.ENUM('monthly', 'yearly'), allowNull: true })
  limit_period: 'monthly' | 'yearly' | null

  /** Maximum applications in the period */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  limit_count: number | null

  /** Select Eligible Gender */
  @Column({ type: DataType.ENUM('both', 'male', 'female'), allowNull: false, defaultValue: 'both' })
  eligible_gender: 'both' | 'male' | 'female'

  /** Restrict portal access while on leave */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  restrict_portal_access: number

  /** Employees can backdate requests */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_backdate: number

  /** Employees must provide a reason */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  require_reason: number

  /** Disable relief officer option */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  disable_relief_officer: number

  /** Restrict relief officer selection */
  @Column({ type: DataType.ENUM('organization', 'subsidiary', 'department'), allowNull: false, defaultValue: 'organization' })
  relief_officer_scope: 'organization' | 'subsidiary' | 'department'

  /** Select Relief Officer Approval */
  @Column({ type: DataType.ENUM('employee', 'line_manager', 'none'), allowNull: false, defaultValue: 'none' })
  relief_officer_approval: 'employee' | 'line_manager' | 'none'

  /** Weekends count as leave days */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  weekends_count: number

  /** Public holidays count as leave days */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  public_holidays_count: number

  /** Supervisor can add additional leave days to reports */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  supervisor_can_add_days: number

  /** [PENDING CONFIRMATION] Leave allowance set up for this policy (allowance structure pending clarification) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  has_allowance: number

  /** Entitlement used when the policy applies to all paygrades or the employee paygrade has no duration */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: true })
  default_duration_days: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => MLeaveRequestType, 'leave_type_id')
  leave_type: MLeaveRequestType

  @BelongsTo(() => HrPolicy, 'dependent_policy_id')
  dependent_policy: HrPolicy
}
