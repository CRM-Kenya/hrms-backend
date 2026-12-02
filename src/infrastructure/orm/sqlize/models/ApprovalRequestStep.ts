import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { ApprovalRequest } from './ApprovalRequest'
import { ApprovalWorkflowStep } from './ApprovalWorkflowStep'
import { Employee } from './Employee'

/**
 * B104 - Common Approval Workflows
 * Resolved approvers, decisions, comments, re-routes, reminders and nudges of an approval instance. Provides the "Approval Details / Approval history / Re-Route" screens for every module.
 */
@Table({
  tableName: 'approval_request_steps',
  timestamps: true,
  underscored: true,
})
export class ApprovalRequestStep extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Parent approval instance */
  @ForeignKey(() => ApprovalRequest)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  approval_request_id: number

  /** Source workflow step */
  @ForeignKey(() => ApprovalWorkflowStep)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  workflow_step_id: number | null

  /** Sequence */
  @Column({ type: DataType.SMALLINT, allowNull: false })
  step_order: number

  /** Display label, e.g. "People Manager" */
  @Column({ type: DataType.STRING(150), allowNull: true })
  step_label: string | null

  /** Resolved approver (NULL while a role step is unclaimed) */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  approver_id: number | null

  /** Step decision */
  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'skipped', 'rerouted'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'skipped' | 'rerouted'

  /** Approval / decline comment */
  @Column({ type: DataType.TEXT, allowNull: true })
  comment: string | null

  /** Employee who took the decision */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  acted_by: number | null

  /** Decision time */
  @Column({ type: DataType.DATE, allowNull: true })
  acted_at: Date | null

  /** Original approver before re-route */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  rerouted_from_id: number | null

  /** Admin who re-routed */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  rerouted_by: number | null

  /** Copied from workflow step */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_optional: number

  /** Automatic reminders sent */
  @Column({ type: DataType.SMALLINT, allowNull: false, defaultValue: 0 })
  reminder_count: number

  /** Last reminder time */
  @Column({ type: DataType.DATE, allowNull: true })
  last_reminded_at: Date | null

  /** "Nudge next approver" actions by requester/admin */
  @Column({ type: DataType.SMALLINT, allowNull: false, defaultValue: 0 })
  nudge_count: number

  /** Last nudge time */
  @Column({ type: DataType.DATE, allowNull: true })
  last_nudged_at: Date | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.DATE, allowNull: true })
  updated_at: Date | null

  @BelongsTo(() => ApprovalRequest, 'approval_request_id')
  approval_request: ApprovalRequest

  @BelongsTo(() => ApprovalWorkflowStep, 'workflow_step_id')
  workflow_step: ApprovalWorkflowStep

  @BelongsTo(() => Employee, 'approver_id')
  approver: Employee

  @BelongsTo(() => Employee, 'acted_by')
  acted_by_ref: Employee

  @BelongsTo(() => Employee, 'rerouted_from_id')
  rerouted_from: Employee

  @BelongsTo(() => Employee, 'rerouted_by')
  rerouted_by_ref: Employee
}
