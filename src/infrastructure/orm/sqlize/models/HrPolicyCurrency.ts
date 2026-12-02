import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Currency } from './Currency'
import { HrPolicy } from './HrPolicy'

/**
 * B203 - Requisition Management
 * Currencies attached to a policy.
 */
@Table({
  tableName: 'hr_policy_currencies',
  timestamps: false,
})
export class HrPolicyCurrency extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Currency */
  @ForeignKey(() => Currency)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  currency_id: number

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency
}
