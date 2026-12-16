import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Designation } from './Designation'
import { HrPolicy } from './HrPolicy'

/**
 * B105 - HR Policy Framework
 * Eligible pay groups of a policy with the per-group values of the "Pay grades" step (leave duration / notice / rollover, requisition amount).
 * A pay grade is the same thing as a pay group = existing m_designation.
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

  /** Notice period for the pay group (leave and exit policies) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  notice_period_days: number | null

  /** Exit policy: payment in lieu of notice allowed */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  pay_in_lieu_of_notice: number

  /** Expense policy: fixed annual amount (KSh) */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  amount: number | null

  /** Expense policy: range minimum */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  min_amount: number | null

  /** Expense policy: range maximum */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  max_amount: number | null

  /** Leave policy: duration for confirmed staff */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: true })
  duration_days: number | null

  /** Leave policy: rollover days */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: true })
  rollover_days: number | null

  /** Leave policy: rollover expiry */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  rollover_expiry_date: string | null

  /** Leave policy: make handover note required */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  handover_note_required: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Designation, 'designation_id')
  designation: Designation
}
