import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalRequestStep } from './ApprovalRequestStep'
import { ApprovalWorkflow } from './ApprovalWorkflow'
import { Employee } from './Employee'
import { HrPolicy } from './HrPolicy'
import { Module } from './Module'

/**
 * B104 - Common Approval Workflows
 * One running approval instance for any business record (leave request, exit request, requisition, promotion, loan, letter ...). Polymorphic link via module_id + entity_type + entity_id so no per-module approver tables are needed.
 */
@Table({
  tableName: 'approval_requests',
  timestamps: true,
  underscored: true,
})
export class ApprovalRequest extends CommonModel {
  /** Workflow snapshot used */
  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  workflow_id: number

  /** Owning module (centralized authorization module registry) */
  @ForeignKey(() => Module)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  module_id: number

  /** Business table name, e.g. leave_request, exit_requests, requisition_requests */
  @Column({ type: DataType.STRING(50), allowNull: false })
  entity_type: string

  /** Primary key of the business record */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  entity_id: number

  /** Policy that selected this workflow (if any) */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Employee the request is about */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  requester_id: number

  /** Employee who raised it (maker) */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  initiated_by: number

  /** Step currently awaiting action */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  current_step_order: number | null

  /** Overall approval status */
  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled', 'bypassed'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'cancelled' | 'bypassed'

  /** Submission time */
  @Column({ type: DataType.DATE, allowNull: false })
  submitted_at: Date

  /** Time the final decision was taken */
  @Column({ type: DataType.DATE, allowNull: true })
  completed_at: Date | null

  /** 1 = active approval cycle of the record (0 when re-submitted) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_current: number

  @BelongsTo(() => ApprovalWorkflow, 'workflow_id')
  workflow: ApprovalWorkflow

  @BelongsTo(() => Module, 'module_id')
  module: Module

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Employee, 'requester_id')
  requester: Employee

  @BelongsTo(() => Employee, 'initiated_by')
  initiated_by_ref: Employee

  @HasMany(() => ApprovalRequestStep, 'approval_request_id')
  approval_request_steps: ApprovalRequestStep[]
}
