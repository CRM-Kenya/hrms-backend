import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { EmployeeConfirmation } from './EmployeeConfirmation'
import { HrPolicy } from './HrPolicy'
import { OnboardingBatchApplicant } from './OnboardingBatchApplicant'
import { OnboardingTemplate } from './OnboardingTemplate'

/**
 * B205 - Onboarding and Confirmation
 * Onboarding batch form: title, welcome message, duration, confirmation policy and template.
 */
@Table({
  tableName: 'onboarding_batches',
  timestamps: true,
  underscored: true,
})
export class OnboardingBatch extends CommonModel {
  /** organization of the record (null: shared by every organization) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Title */
  @Column({ type: DataType.STRING(150), allowNull: false })
  title: string

  /** Welcome message */
  @Column({ type: DataType.TEXT, allowNull: false })
  welcome_message: string

  /** Duration from */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  start_date: string

  /** Duration to */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  end_date: string

  /** Confirmation policy */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  confirmation_policy_id: number

  /** Onboarding template */
  @ForeignKey(() => OnboardingTemplate)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  onboarding_template_id: number

  /** Batch status */
  @Column({ type: DataType.ENUM('draft', 'ongoing', 'completed'), allowNull: false, defaultValue: 'draft' })
  status: 'draft' | 'ongoing' | 'completed'

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => HrPolicy, 'confirmation_policy_id')
  confirmation_policy: HrPolicy

  @BelongsTo(() => OnboardingTemplate, 'onboarding_template_id')
  onboarding_template: OnboardingTemplate

  @HasMany(() => OnboardingBatchApplicant, 'batch_id')
  onboarding_batch_applicants: OnboardingBatchApplicant[]

  @HasMany(() => EmployeeConfirmation, 'batch_id')
  employee_confirmations: EmployeeConfirmation[]
}
