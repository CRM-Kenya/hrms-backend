import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { PermissionRule } from './PermissionRule'
import { RuleConditionOperator } from '@/infrastructure/configs/constants/enums'

/**
 * One condition row for a `permission_rules` header. `field_name` is a real record
 * column/nested-path (e.g. "lead_owner", "$salesLead.created_by$") OR a "requester.*"
 * pseudo-field (e.g. "requester.department_id") evaluated against the requesting
 * employee instead of the record — see RuleConditionOperator doc comment.
 */
@Table({
  tableName: 'permission_rule_access',
  timestamps: false,
})
export default class PermissionRuleAccess extends CommonModelMasters {
  @ForeignKey(() => PermissionRule)
  @Column({ field: 'rule_id' })
  ruleId!: number

  @Column({ field: 'field_name' })
  fieldName!: string

  @Column
  operator!: RuleConditionOperator

  @Column({ field: 'comparison_value', type: DataType.STRING(255), allowNull: true })
  comparisonValue!: string | null

  @Column({ field: 'sort_order' })
  sortOrder!: number

  @BelongsTo(() => PermissionRule)
  rule!: PermissionRule
}
