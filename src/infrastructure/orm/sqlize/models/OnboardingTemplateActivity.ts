import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { OnboardingTemplate } from './OnboardingTemplate'

/**
 * B205 - Onboarding and Confirmation
 * One activity of the induction pack of an onboarding template.
 */
@Table({
  tableName: 'onboarding_template_activities',
  timestamps: true,
  underscored: true,
})
export class OnboardingTemplateActivity extends CommonModel {
  @ForeignKey(() => OnboardingTemplate)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  template_id: number

  @Column({ type: DataType.STRING(255), allowNull: false })
  activity_name: string

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null

  /** Days the activity takes */
  @Column({ type: DataType.INTEGER, allowNull: true })
  duration_days: number | null

  /** Order inside the template */
  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 1 })
  sequence_no: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => OnboardingTemplate, 'template_id')
  template: OnboardingTemplate
}
