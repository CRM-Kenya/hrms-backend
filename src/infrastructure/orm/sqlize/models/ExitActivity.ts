import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ExitActivityDependency } from './ExitActivityDependency'
import { ExitActivityExitMode } from './ExitActivityExitMode'
import { ExitRequestActivity } from './ExitRequestActivity'
import { Survey } from './Survey'

/**
 * B206 - Exit Management
 * Exit activity configuration (Exit survey, Clearance, Return assets, Exit interview) - the 5-step wizard: Overview, Activity details, Confirmation, Comments, Reminders.
 */
@Table({
  tableName: 'exit_activities',
  timestamps: true,
  underscored: true,
})
export class ExitActivity extends CommonModel {
  /** Activity type */
  @Column({ type: DataType.ENUM('exit_survey', 'clearance', 'return_assets', 'exit_interview'), allowNull: false })
  activity_type: 'exit_survey' | 'clearance' | 'return_assets' | 'exit_interview'

  /** Title of this activity */
  @Column({ type: DataType.STRING(120), allowNull: false })
  title: string

  /** Describe this activity */
  @Column({ type: DataType.STRING(250), allowNull: true })
  description: string | null

  /** [PENDING CONFIRMATION] Clearance type, e.g. General clearance (option list pending clarification) */
  @Column({ type: DataType.STRING(50), allowNull: true })
  clearance_type: string | null

  /** Survey used when activity_type = exit_survey */
  @ForeignKey(() => Survey)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  survey_id: number | null

  /** Enable proof of clearance upload when marking complete */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  require_proof_upload: number

  /** When should this activity be completed */
  @Column({ type: DataType.ENUM('last_working_day', 'days_before_last_working_day'), allowNull: false, defaultValue: 'last_working_day' })
  completion_timing: 'last_working_day' | 'days_before_last_working_day'

  /** Days before last working day */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  completion_offset_days: number | null

  /** Confirmation by assignee */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  assignee_can_confirm: number

  /** Confirmation by admin */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  admin_can_confirm: number

  /** Exiting employee comment enabled */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  employee_comment_enabled: number

  /** Exiting employee comment required */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  employee_comment_required: number

  /** Assignee/admin comment enabled */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  assignee_comment_enabled: number

  /** Assignee/admin comment required */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  assignee_comment_required: number

  /** [PENDING CONFIRMATION] Enable reminder for pending exit activities */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  reminder_enabled: number

  /** Days before completion day the reminder is sent */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  reminder_days_before: number | null

  /** Reminder frequency */
  @Column({ type: DataType.ENUM('daily', 'weekly'), allowNull: true })
  reminder_frequency: 'daily' | 'weekly' | null

  /** Escalate when no action after reminders */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  escalate: number

  /** Number of reminders before escalating */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  reminders_before_escalation: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Survey, 'survey_id')
  survey: Survey

  @HasMany(() => ExitActivityExitMode, 'exit_activity_id')
  exit_activity_exit_modes: ExitActivityExitMode[]

  @HasMany(() => ExitActivityDependency, 'exit_activity_id')
  exit_activity_dependencies_by_exit_activity: ExitActivityDependency[]

  @HasMany(() => ExitActivityDependency, 'depends_on_activity_id')
  exit_activity_dependencies_by_depends_on_activity: ExitActivityDependency[]

  @HasMany(() => ExitRequestActivity, 'exit_activity_id')
  exit_request_activities: ExitRequestActivity[]
}
