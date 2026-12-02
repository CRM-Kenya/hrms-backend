import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Currency } from './Currency'
import { Employee } from './Employee'
import { HrPolicy } from './HrPolicy'

/**
 * B203 - Requisition Management
 * Requisition balance per employee, policy and interval period (view balance, accrual, proration, rollover).
 */
@Table({
  tableName: 'employee_requisition_balances',
  timestamps: true,
  underscored: true,
})
export class EmployeeRequisitionBalance extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Expense policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Interval start */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  period_start: string

  /** Interval end */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  period_end: string

  /** Entitlement for the period */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: false, defaultValue: 0 })
  entitled_amount: number

  /** Approved / paid amount */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: false, defaultValue: 0 })
  used_amount: number

  /** Rolled over from previous period */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: false, defaultValue: 0 })
  rollover_amount: number

  /** Available balance */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: false, defaultValue: 0 })
  balance_amount: number

  /** Currency */
  @ForeignKey(() => Currency)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  currency_id: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.DATE, allowNull: true })
  updated_at: Date | null

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency
}
