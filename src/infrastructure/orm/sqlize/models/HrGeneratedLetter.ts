import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { EmployeeConfirmation } from './EmployeeConfirmation'
import { EmployeePromotion } from './EmployeePromotion'
import { ExitRequest } from './ExitRequest'
import { OnboardingApplicant } from './OnboardingApplicant'
import { RequisitionRequest } from './RequisitionRequest'
import { Template } from './Template'

/**
 * B103 - System Control
 * Every letter / certificate generated from a template for an employee or onboarding applicant (Certificate of Service records, Offer Letter requests, Confirmation letters, Promotion letters, Loan offers).
 */
@Table({
  tableName: 'hr_generated_letters',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class HrGeneratedLetter extends CommonModel {
  /** Reference number */
  @Column({ type: DataType.STRING(30), allowNull: true })
  code: string | null

  /** Template used */
  @ForeignKey(() => Template)
  @Column({ type: DataType.INTEGER, allowNull: false })
  template_id: number

  /** Kind of letter */
  @Column({ type: DataType.ENUM('certificate_of_service', 'offer_letter', 'confirmation_letter', 'promotion_letter', 'loan_offer_letter', 'other', 'appointment_letter', 'salary_review_letter', 'training_certificate'), allowNull: false })
  letter_type: 'certificate_of_service' | 'offer_letter' | 'confirmation_letter' | 'promotion_letter' | 'loan_offer_letter' | 'other' | 'appointment_letter' | 'salary_review_letter' | 'training_certificate'

  /** Recipient employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  employee_id: number | null

  /** Recipient applicant (offer letters) */
  @ForeignKey(() => OnboardingApplicant)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  applicant_id: number | null

  /** Source business table (exit_requests, employee_confirmations, employee_promotions, emp_loans ...) */
  @Column({ type: DataType.STRING(50), allowNull: true })
  entity_type: string | null

  /** Source record id */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  entity_id: number | null

  /** Rendered letter body with placeholders resolved */
  @Column({ type: DataType.TEXT('long'), allowNull: true })
  content: string | null

  /** Generated PDF path */
  @Column({ type: DataType.TEXT, allowNull: true })
  file_path: string | null

  /** Letter lifecycle status */
  @Column({ type: DataType.ENUM('draft', 'pending_approval', 'approved', 'sent', 'accepted', 'rejected', 'expired', 'cancelled'), allowNull: false, defaultValue: 'draft' })
  status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'cancelled'

  /** Sent via mail or handed over manually */
  @Column({ type: DataType.ENUM('email', 'manual'), allowNull: true })
  delivery_mode: 'email' | 'manual' | null

  /** Time sent */
  @Column({ type: DataType.DATE, allowNull: true })
  sent_at: Date | null

  /** Offer expiry date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  expires_on: string | null

  /** Acceptance / rejection time */
  @Column({ type: DataType.DATE, allowNull: true })
  responded_at: Date | null

  @BelongsTo(() => Template, 'template_id')
  template: Template

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => OnboardingApplicant, 'applicant_id')
  applicant: OnboardingApplicant

  @HasMany(() => ExitRequest, 'certificate_letter_id')
  exit_requests: ExitRequest[]

  @HasMany(() => EmployeeConfirmation, 'letter_id')
  employee_confirmations: EmployeeConfirmation[]

  @HasMany(() => RequisitionRequest, 'letter_id')
  requisition_requests: RequisitionRequest[]

  @HasMany(() => EmployeePromotion, 'letter_id')
  employee_promotions: EmployeePromotion[]
}
