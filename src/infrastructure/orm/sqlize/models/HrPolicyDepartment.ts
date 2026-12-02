import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Department } from './Department'
import { HrPolicy } from './HrPolicy'

/**
 * B105 - HR Policy Framework
 * Applicable departments / units of a policy ("Departments" step of expense, overtime and service policies).
 */
@Table({
  tableName: 'hr_policy_departments',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrPolicyDepartment extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Applicable department */
  @ForeignKey(() => Department)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  department_id: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Department, 'department_id')
  department: Department
}
