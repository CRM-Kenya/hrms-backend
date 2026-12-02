import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalRequestStep } from './ApprovalRequestStep'
import { ApprovalWorkflow } from './ApprovalWorkflow'
import { Department } from './Department'
import { Designation } from './Designation'
import { Employee } from './Employee'
import { MJobRoles } from './MJobRoles'

/**
 * B104 - Common Approval Workflows
 * Ordered approval steps of a workflow. A step is either a Reporting-Line approver (resolved from the employee hierarchy) or an Admin (Role) approver (resolved from department / designation / job role).
 */
@Table({
  tableName: 'approval_workflow_steps',
  timestamps: true,
  underscored: true,
})
export class ApprovalWorkflowStep extends CommonModel {
  /** Parent workflow */
  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  workflow_id: number

  /** Sequence of the step (1 = first approver) */
  @Column({ type: DataType.SMALLINT, allowNull: false })
  step_order: number

  /** How the approver is resolved */
  @Column({ type: DataType.ENUM('reporting_line', 'admin_role', 'employee'), allowNull: false })
  approver_type: 'reporting_line' | 'admin_role' | 'employee'

  /** [PENDING CONFIRMATION] Used when approver_type = reporting_line (People Manager, Partner, CEO ... exact list pending clarification) */
  @Column({ type: DataType.ENUM('line_manager', 'hod', 'partner', 'director', 'ceo'), allowNull: true })
  reporting_line_type: 'line_manager' | 'hod' | 'partner' | 'director' | 'ceo' | null

  /** Admin role: approvers from this department (e.g. People & Culture) */
  @ForeignKey(() => Department)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  department_id: number | null

  /** Admin role: approvers holding this designation (e.g. Director) */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  designation_id: number | null

  /** Admin role: approvers holding this job role (e.g. Director - People & Culture) */
  @ForeignKey(() => MJobRoles)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  job_role_id: number | null

  /** Fixed approver when approver_type = employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  employee_id: number | null

  /** Step can be skipped ("Optional" checkbox) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_optional: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => ApprovalWorkflow, 'workflow_id')
  workflow: ApprovalWorkflow

  @BelongsTo(() => Department, 'department_id')
  department: Department

  @BelongsTo(() => Designation, 'designation_id')
  designation: Designation

  @BelongsTo(() => MJobRoles, 'job_role_id')
  job_role: MJobRoles

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @HasMany(() => ApprovalRequestStep, 'workflow_step_id')
  approval_request_steps: ApprovalRequestStep[]
}
