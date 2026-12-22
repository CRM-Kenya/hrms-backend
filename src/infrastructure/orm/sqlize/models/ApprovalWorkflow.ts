import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalRequest } from './ApprovalRequest'
import { ApprovalWorkflowStep } from './ApprovalWorkflowStep'
import { HrExitPolicyInitiator } from './HrExitPolicyInitiator'
import { HrLetterTemplate } from './HrLetterTemplate'
import { HrLoanPolicyDetail } from './HrLoanPolicyDetail'
import { HrModuleSetting } from './HrModuleSetting'
import { HrPolicy } from './HrPolicy'

/**
 * B104 - Common Approval Workflows
 * Common approval workflow definition shared by ALL HRMS modules and available to CRM modules (Approval Workflow list / Create / Edit screens).
 */
@Table({
  tableName: 'approval_workflows',
  timestamps: true,
  underscored: true,
})
export class ApprovalWorkflow extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Workflow name (e.g. Annual Leave, Profile Update, Probation Confirmation) */
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** Comment Settings: show approval comment box */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  show_approval_comment: number

  /** Comment Settings: approval comment is mandatory */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  approval_comment_required: number

  /** Comment Settings: show decline comment box */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  show_decline_comment: number

  /** Comment Settings: decline comment is mandatory */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  decline_comment_required: number

  /** [PENDING CONFIRMATION] Reminder Settings: remind approvers of pending requests */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  reminder_enabled: number

  /** [PENDING CONFIRMATION] Reminder frequency (only "Daily" visible on screen; other values pending clarification) */
  @Column({ type: DataType.ENUM('daily', 'weekly'), allowNull: true })
  reminder_frequency: 'daily' | 'weekly' | null

  /** Time of day the reminder is sent (e.g. 09:00) */
  @Column({ type: DataType.TIME, allowNull: true })
  reminder_time: string | null

  /** Enable auto re-route when an approver is unavailable */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  auto_reroute_enabled: number

  /** [PENDING CONFIRMATION] Escalate when the approver does not act (HRMS.xlsx: "Escalation Rules & Automatic Reassignment") - rule detail PENDING CONFIRMATION */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  escalation_enabled: number

  /** [PENDING CONFIRMATION] Number of reminders before escalating to the next level - PENDING CONFIRMATION */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  escalate_after_reminders: number | null

  /** Prevents the requester/creator from approving their own request */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  maker_checker_enabled: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => ApprovalWorkflowStep, 'workflow_id')
  approval_workflow_steps: ApprovalWorkflowStep[]

  @HasMany(() => ApprovalRequest, 'workflow_id')
  approval_requests: ApprovalRequest[]

  @HasMany(() => HrPolicy, 'approval_workflow_id')
  hr_policies: HrPolicy[]

  @HasMany(() => HrLetterTemplate, 'approval_workflow_id')
  hr_letter_templates: HrLetterTemplate[]

  @HasMany(() => HrModuleSetting, 'approval_workflow_id')
  hr_module_settings: HrModuleSetting[]

  @HasMany(() => HrExitPolicyInitiator, 'approval_workflow_id')
  hr_exit_policy_initiators: HrExitPolicyInitiator[]

  @HasMany(() => HrLoanPolicyDetail, 'booking_approval_workflow_id')
  hr_loan_policy_details: HrLoanPolicyDetail[]
}
