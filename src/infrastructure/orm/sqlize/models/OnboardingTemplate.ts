import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { OnboardingBatch } from './OnboardingBatch'
import { OnboardingTemplateActivity } from './OnboardingTemplateActivity'

/**
 * B205 - Onboarding and Confirmation
 * Onboarding template (manual template creation).
 */
@Table({
  tableName: 'onboarding_templates',
  timestamps: true,
  underscored: true,
})
export class OnboardingTemplate extends CommonModel {
  /** organization of the record (null: shared by every organization) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Name of template */
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** Welcome message */
  @Column({ type: DataType.TEXT, allowNull: true })
  welcome_message: string | null

  /** Days to switch to full account */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  days_to_full_account: number | null

  /** Activity duration in days */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  activity_duration_days: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => OnboardingBatch, 'onboarding_template_id')
  onboarding_batches: OnboardingBatch[]

  @HasMany(() => OnboardingTemplateActivity, 'template_id')
  activities: OnboardingTemplateActivity[]
}
