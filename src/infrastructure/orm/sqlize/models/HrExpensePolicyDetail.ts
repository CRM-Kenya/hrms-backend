import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrPolicy } from './HrPolicy'

/**
 * B203 - Requisition Management
 * Expense-policy attributes. 1:1 with hr_policies where policy_type = expense.
 */
@Table({
  tableName: 'hr_expense_policy_details',
  timestamps: true,
  underscored: true,
})
export class HrExpensePolicyDetail extends CommonModel {
  /** Policy header */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Expense interval type */
  @Column({ type: DataType.ENUM('no_interval', 'monthly', 'quarterly', 'biannual', 'annual', 'one_off'), allowNull: false, defaultValue: 'no_interval' })
  interval_type: 'no_interval' | 'monthly' | 'quarterly' | 'biannual' | 'annual' | 'one_off'

  /** Employees can view requisition balance/amount */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  show_balance_to_employee: number

  /** Monthly unclaimed requisition rolls over */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  rollover_unclaimed: number

  /** Enable multicurrency */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  enable_multicurrency: number

  /** Employees confirm receipt of payment */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  enable_confirm_receipt: number

  /** Auto Payment Disbursement Method */
  @Column({ type: DataType.ENUM('none', 'payroll', 'off_payroll'), allowNull: false, defaultValue: 'none' })
  auto_payment_method: 'none' | 'payroll' | 'off_payroll'

  /** Employee Reconciliation Block */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  reconciliation_block: number

  /** Requisition amount type (amounts per paygrade in hr_policy_paygrades) */
  @Column({ type: DataType.ENUM('fixed', 'range'), allowNull: false, defaultValue: 'fixed' })
  amount_type: 'fixed' | 'range'

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
