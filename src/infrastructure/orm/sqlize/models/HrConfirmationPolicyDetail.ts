import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrPolicy } from './HrPolicy'
import { Template } from './Template'

/**
 * B205 - Onboarding and Confirmation
 * Confirmation-specific attributes of a policy. 1:1 with hr_policies where policy_type = confirmation.
 */
@Table({
  tableName: 'hr_confirmation_policy_details',
  timestamps: true,
  underscored: true,
})
export class HrConfirmationPolicyDetail extends CommonModel {
  /** Policy header */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** [PENDING CONFIRMATION] Attach Verification (verification structure pending - "Ask GT Kenya") */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  attach_verification: number

  /** Attach Confirmation Letter */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  attach_confirmation_letter: number

  /** Confirmation letter template */
  @ForeignKey(() => Template)
  @Column({ type: DataType.INTEGER, allowNull: true })
  letter_template_id: number | null

  /** Probation duration in months */
  @Column({ type: DataType.SMALLINT, allowNull: false })
  duration_months: number

  /** Appraise employee before confirmation */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  appraise_employee: number

  /** Enable confirmation reminder notification (timings stored in hr_notification_settings) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  reminder_enabled: number

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Template, 'letter_template_id')
  letter_template: Template
}
