import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { HrPolicy } from './HrPolicy'

/**
 * B105 - HR Policy Framework
 * Optional key/value metadata of a policy ("Policy metadata (optional)") sent with payments to the finance system.
 */
@Table({
  tableName: 'hr_policy_metadata',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrPolicyMetadata extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Metadata key */
  @Column({ type: DataType.STRING(100), allowNull: false })
  meta_key: string

  /** Metadata value */
  @Column({ type: DataType.STRING(500), allowNull: true })
  meta_value: string | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
