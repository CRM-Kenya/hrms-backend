import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { ApprovalWorkflow } from './ApprovalWorkflow'
import { HrPolicy } from './HrPolicy'

/**
 * B206 - Exit Management
 * Initiators allowed by an exit policy with the workflow for each and the by-pass approval switch.
 */
@Table({
  tableName: 'hr_exit_policy_initiators',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrExitPolicyInitiator extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Exit policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Who may initiate */
  @Column({ type: DataType.ENUM('employee', 'line_manager', 'hod', 'administrator'), allowNull: false })
  initiator_type: 'employee' | 'line_manager' | 'hod' | 'administrator'

  /** Workflow for requests raised by this initiator */
  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  approval_workflow_id: number | null

  /** By-pass approval */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  bypass_approval: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => ApprovalWorkflow, 'approval_workflow_id')
  approval_workflow: ApprovalWorkflow
}
