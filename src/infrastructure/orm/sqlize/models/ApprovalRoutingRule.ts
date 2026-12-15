import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalWorkflow } from './ApprovalWorkflow'

/**
 * B104 - Common Approval Workflows
 * Routing rule: a request that matches all filled conditions takes this workflow (lowest priority number first).
 */
@Table({ tableName: 'approval_routing_rules', timestamps: true, underscored: true })
export class ApprovalRoutingRule extends CommonModel {
  @Column({ type: DataType.STRING(100), allowNull: false })
  module_code: string

  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 100 })
  priority: number

  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  workflow_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  @Column({ type: DataType.DECIMAL(6, 2), allowNull: true })
  min_days: number | null

  @Column({ type: DataType.DECIMAL(6, 2), allowNull: true })
  max_days: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  department_id: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  designation_id: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  paygrade_id: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  job_role_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => ApprovalWorkflow, 'workflow_id')
  workflow: ApprovalWorkflow
}
