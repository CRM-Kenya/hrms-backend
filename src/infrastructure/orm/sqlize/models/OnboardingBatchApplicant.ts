import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { OnboardingApplicant } from './OnboardingApplicant'
import { OnboardingBatch } from './OnboardingBatch'

/**
 * B205 - Onboarding and Confirmation
 * Applicants added to an onboarding batch ("Add applicants to Onboarding").
 */
@Table({
  tableName: 'onboarding_batch_applicants',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class OnboardingBatchApplicant extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Onboarding batch */
  @ForeignKey(() => OnboardingBatch)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  batch_id: number

  /** Applicant */
  @ForeignKey(() => OnboardingApplicant)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  applicant_id: number

  /** Onboarding status of the applicant in the batch */
  @Column({ type: DataType.ENUM('ongoing', 'completed'), allowNull: false, defaultValue: 'ongoing' })
  status: 'ongoing' | 'completed'

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => OnboardingBatch, 'batch_id')
  batch: OnboardingBatch

  @BelongsTo(() => OnboardingApplicant, 'applicant_id')
  applicant: OnboardingApplicant
}
