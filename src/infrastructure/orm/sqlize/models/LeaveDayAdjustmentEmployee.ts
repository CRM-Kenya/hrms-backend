import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Employee } from './Employee'
import { HrPolicy } from './HrPolicy'
import { LeaveDayAdjustment } from './LeaveDayAdjustment'

/**
 * B107 - Leave Management
 * Per-employee result of an adjustment (the rows listed on the Additional / Blocked / Reserved Leave Days screens); source for employee_leave_balance recalculation.
 */
@Table({
  tableName: 'leave_day_adjustment_employees',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class LeaveDayAdjustmentEmployee extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Adjustment header */
  @ForeignKey(() => LeaveDayAdjustment)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  adjustment_id: number

  /** Affected employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Leave policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Days applied to this employee */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false })
  days: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => LeaveDayAdjustment, 'adjustment_id')
  adjustment: LeaveDayAdjustment

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
