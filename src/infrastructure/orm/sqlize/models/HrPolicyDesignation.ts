import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Designation } from './Designation'
import { HrPolicy } from './HrPolicy'

/**
 * B105 - HR Policy Framework
 * Applicable Pay Groups of a policy (exit policy "Pay groups" step). Pay Group = existing m_designation.
 */
@Table({
  tableName: 'hr_policy_designations',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrPolicyDesignation extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Pay group (designation) */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  designation_id: number

  /** Exit policy: notice period for the pay group */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  notice_period_days: number | null

  /** Exit policy: payment in lieu of notice allowed */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  pay_in_lieu_of_notice: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Designation, 'designation_id')
  designation: Designation
}
