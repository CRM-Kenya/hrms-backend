import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { ExitActivity } from './ExitActivity'
import { ExitRequest } from './ExitRequest'
import { SurveyResponse } from './SurveyResponse'

/**
 * B206 - Exit Management
 * Activities generated for a specific exit (Ongoing exit); tracks completion, comments and proof.
 */
@Table({
  tableName: 'exit_request_activities',
  timestamps: true,
  underscored: true,
})
export class ExitRequestActivity extends CommonModel {
  /** Exit request */
  @ForeignKey(() => ExitRequest)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_request_id: number

  /** Activity definition */
  @ForeignKey(() => ExitActivity)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_activity_id: number

  /** Resolved assignee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  assignee_id: number | null

  /** Completion due date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  due_date: string | null

  /** Activity status */
  @Column({ type: DataType.ENUM('not_started', 'in_progress', 'completed', 'waived'), allowNull: false, defaultValue: 'not_started' })
  status: 'not_started' | 'in_progress' | 'completed' | 'waived'

  /** Who marked it complete */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  completed_by: number | null

  /** Completion time */
  @Column({ type: DataType.DATE, allowNull: true })
  completed_at: Date | null

  /** Exiting employee comment */
  @Column({ type: DataType.TEXT, allowNull: true })
  employee_comment: string | null

  /** Assignee / admin comment */
  @Column({ type: DataType.TEXT, allowNull: true })
  assignee_comment: string | null

  /** Exit survey response */
  @ForeignKey(() => SurveyResponse)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  survey_response_id: number | null

  /** Reminders sent */
  @Column({ type: DataType.SMALLINT, allowNull: false, defaultValue: 0 })
  reminder_count: number

  /** Escalation time */
  @Column({ type: DataType.DATE, allowNull: true })
  escalated_at: Date | null

  @BelongsTo(() => ExitRequest, 'exit_request_id')
  exit_request: ExitRequest

  @BelongsTo(() => ExitActivity, 'exit_activity_id')
  exit_activity: ExitActivity

  @BelongsTo(() => Employee, 'assignee_id')
  assignee: Employee

  @BelongsTo(() => Employee, 'completed_by')
  completed_by_ref: Employee

  @BelongsTo(() => SurveyResponse, 'survey_response_id')
  survey_response: SurveyResponse
}
