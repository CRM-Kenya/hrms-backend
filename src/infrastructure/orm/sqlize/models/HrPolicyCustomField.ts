import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { HrPolicy } from './HrPolicy'

/**
 * B203 - Requisition Management
 * Custom form fields of a service policy (Date for WFH, description / documents for Other Requests ...). Requirement note says this may be optional - see clarifications.
 */
@Table({
  tableName: 'hr_policy_custom_fields',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrPolicyCustomField extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Field label */
  @Column({ type: DataType.STRING(150), allowNull: false })
  label: string

  /** Custom field type */
  @Column({ type: DataType.ENUM('dropdown', 'radio', 'checkbox', 'input', 'number', 'textarea', 'file', 'date', 'time', 'country', 'multiple_option'), allowNull: false })
  field_type: 'dropdown' | 'radio' | 'checkbox' | 'input' | 'number' | 'textarea' | 'file' | 'date' | 'time' | 'country' | 'multiple_option'

  /** Options for choice fields */
  @Column({ type: DataType.JSON, allowNull: true })
  options: Record<string, unknown> | unknown[] | null

  /** Mandatory */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_required: number

  /** Display order */
  @Column({ type: DataType.SMALLINT, allowNull: false, defaultValue: 0 })
  sort_order: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
