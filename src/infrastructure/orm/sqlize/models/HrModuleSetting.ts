import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalWorkflow } from './ApprovalWorkflow'
import { Module } from './Module'

/**
 * B106 - HRMS Settings
 * Key/value settings per module (Exit General Settings, Leave Settings, Promotion Request Settings, global maker-checker ...). One row per setting.
 */
@Table({
  tableName: 'hr_module_settings',
  timestamps: true,
  underscored: true,
})
export class HrModuleSetting extends CommonModel {
  /** Module the setting belongs to */
  @ForeignKey(() => Module)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  module_id: number

  /** Setting identifier, e.g. exit.exit_on_last_day */
  @Column({ type: DataType.STRING(100), allowNull: false })
  setting_key: string

  /** Value stored as text */
  @Column({ type: DataType.TEXT, allowNull: true })
  setting_value: string | null

  /** How to interpret setting_value */
  @Column({ type: DataType.ENUM('boolean', 'number', 'string', 'json'), allowNull: false, defaultValue: 'boolean' })
  value_type: 'boolean' | 'number' | 'string' | 'json'

  /** Workflow selected by settings that require one (e.g. re-instatement approval) */
  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  approval_workflow_id: number | null

  /** Label shown on the settings screen */
  @Column({ type: DataType.STRING(255), allowNull: true })
  description: string | null

  @BelongsTo(() => Module, 'module_id')
  module: Module

  @BelongsTo(() => ApprovalWorkflow, 'approval_workflow_id')
  approval_workflow: ApprovalWorkflow
}
