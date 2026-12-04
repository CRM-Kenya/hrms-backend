import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  HasMany,
  DataType,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Module } from './Module'
import { PermissionAction, VisibilityScope } from '@/infrastructure/configs/constants/enums'
import PermissionRuleAccess from './PermissionRuleAccess'

/**
 * Generic Rule Engine header row. Replaces the fixed boolean ownership columns on the
 * legacy `rule` table (lead_owner/project_incharge/...) with data: every "dimension" a
 * rule can match on is a `permission_rule_access` row instead of a schema column.
 * `rule`/`rule_access_through` are untouched and continue to serve the legacy bespoke
 * visibility functions during the dual-engine migration period.
 */
@Table({
  tableName: 'permission_rules',
  timestamps: false,
})
export class PermissionRule extends CommonModel {
  @Column
  name!: string

  /** NULL = applies to EVERY module for this action */
  @ForeignKey(() => Module)
  @Column({ field: 'module_id', type: DataType.INTEGER, allowNull: true })
  moduleId!: number | null

  @Column({
    type: DataType.ENUM(
      'can_view',
      'can_create',
      'can_update',
      'can_delete',
      'can_approve',
      'can_verify',
      'can_export',
    ),
  })
  action!: PermissionAction

  @Column({
    field: 'visibility_scope',
    type: DataType.ENUM('SELF', 'HIERARCHY', 'SERVICE_LINE', 'ALL'),
  })
  visibilityScope!: VisibilityScope | null

  @Column({ field: 'permission_priority' })
  permissionPriority!: number

  @Column({
    field: 'condition_logic',
    type: DataType.ENUM('AND', 'OR'),
  })
  conditionLogic!: 'AND' | 'OR'

  @Column({ type: DataType.STRING(500), allowNull: true })
  description!: string | null

  @Column({ field: 'is_active' })
  isActive!: boolean

  @BelongsTo(() => Module)
  module!: Module

  @HasMany(() => PermissionRuleAccess)
  conditions!: PermissionRuleAccess[]
}
