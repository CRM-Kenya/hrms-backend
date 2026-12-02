import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { HrPolicy } from './HrPolicy'
import { LeaveDayAdjustment } from './LeaveDayAdjustment'

/**
 * B107 - Leave Management
 * Leave policies selected on a reserve / additional / block action (multi-select).
 */
@Table({
  tableName: 'leave_day_adjustment_policies',
  timestamps: false,
})
export class LeaveDayAdjustmentPolicy extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Adjustment header */
  @ForeignKey(() => LeaveDayAdjustment)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  adjustment_id: number

  /** Leave policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  @BelongsTo(() => LeaveDayAdjustment, 'adjustment_id')
  adjustment: LeaveDayAdjustment

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
