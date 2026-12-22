import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalWorkflow } from './ApprovalWorkflow'
import { Employee } from './Employee'
import { Template } from './Template'

/**
 * B103 - System Control
 * HR letter / certificate settings that extend the existing `templates` row (body, name and category stay in `templates`). One master for Certificate of Service, Offer Letter, Confirmation Letter, Promotion Letter and Loan Offer templates.
 */
@Table({
  tableName: 'hr_letter_templates',
  timestamps: true,
  underscored: true,
})
export class HrLetterTemplate extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Existing template row holding name + HTML body */
  @ForeignKey(() => Template)
  @Column({ type: DataType.INTEGER, allowNull: false })
  template_id: number

  /** Kind of HR letter */
  @Column({ type: DataType.ENUM('certificate_of_service', 'offer_letter', 'confirmation_letter', 'promotion_letter', 'loan_offer_letter', 'other', 'appointment_letter', 'salary_review_letter', 'training_certificate'), allowNull: false })
  letter_type: 'certificate_of_service' | 'offer_letter' | 'confirmation_letter' | 'promotion_letter' | 'loan_offer_letter' | 'other' | 'appointment_letter' | 'salary_review_letter' | 'training_certificate'

  /** Template description */
  @Column({ type: DataType.STRING(500), allowNull: true })
  description: string | null

  /** Welcome message (offer letter templates) */
  @Column({ type: DataType.TEXT, allowNull: true })
  welcome_message: string | null

  /** Uploaded background image path */
  @Column({ type: DataType.TEXT, allowNull: true })
  background_image: string | null

  /** Use image as */
  @Column({ type: DataType.ENUM('letterhead', 'watermark'), allowNull: true })
  background_image_usage: 'letterhead' | 'watermark' | null

  /** Signatory of the letter / certificate */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  signatory_employee_id: number | null

  /** Uploaded signature image path */
  @Column({ type: DataType.TEXT, allowNull: true })
  signature_image: string | null

  /** Approval workflow: yes/no */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  requires_approval: number

  /** Workflow when approval is required */
  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  approval_workflow_id: number | null

  /** Offer expiry in days */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  expiry_days: number | null

  /** Editor "Set margin" value */
  @Column({ type: DataType.STRING(50), allowNull: true })
  page_margin: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Template, 'template_id')
  template: Template

  @BelongsTo(() => Employee, 'signatory_employee_id')
  signatory_employee: Employee

  @BelongsTo(() => ApprovalWorkflow, 'approval_workflow_id')
  approval_workflow: ApprovalWorkflow
}
