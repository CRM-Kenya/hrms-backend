import { AutoIncrement, Column, DataType, Model, PrimaryKey, Table } from 'sequelize-typescript'

/**
 * B106 - HRMS Settings
 * Generic target / recipient mapping used wherever a screen says "All staff / department / location / paygrade / job role / employee group / specific employee / line manager / HOD / admin". One mapping table replaces separate recipient pivots per module.
 */
@Table({
  tableName: 'hr_audience_targets',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrAudienceTarget extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Owning table: announcement, survey_administrations, hr_notification_settings, exit_activities, leave_day_adjustments, hr_letter_templates, hr_exit_policy_initiators */
  @Column({ type: DataType.STRING(50), allowNull: false })
  owner_type: string

  /** Primary key of the owning record */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  owner_id: number

  /** Role of the target: audience, recipient, assignee, confirm_admin, reminder, escalation, cc */
  @Column({ type: DataType.STRING(30), allowNull: false, defaultValue: 'audience' })
  purpose: string

  /** Kind of target */
  @Column({ type: DataType.ENUM('all', 'employee', 'department', 'designation', 'job_role', 'paygrade', 'employee_group', 'office', 'location', 'line_manager', 'hod', 'self', 'admin_role'), allowNull: false })
  target_type: 'all' | 'employee' | 'department' | 'designation' | 'job_role' | 'paygrade' | 'employee_group' | 'office' | 'location' | 'line_manager' | 'hod' | 'self' | 'admin_role'

  /** PK in the target master (NULL for all / line_manager / hod / self) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  target_id: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null
}
