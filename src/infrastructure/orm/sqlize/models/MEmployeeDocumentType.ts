import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/**
 * B102 - Employee Module Enhancements
 * Upload types for employee attachments (Address Proof, ID/Passport, NSSF, NHIF, KRA PIN, Bank Card, Employee Information Form, Certified Payslips, Signed Offer Letter, Recommendation Letters, CV, Marriage Certificate/Affidavit, Appointment Letter, Birth Certificate/Notification, Qualification Proof, Training Proof).
 */
@Table({
  tableName: 'm_employee_document_type',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class MEmployeeDocumentType extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Document type name */
  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string

  /** Unique code */
  @Column({ type: DataType.STRING(30), allowNull: false })
  code: string

  /** Where the upload is used */
  @Column({ type: DataType.ENUM('personal_document', 'address_proof', 'qualification_proof', 'training_proof', 'other'), allowNull: false, defaultValue: 'personal_document' })
  category: 'personal_document' | 'address_proof' | 'qualification_proof' | 'training_proof' | 'other'

  /** 0 = only one active document per employee for this type (rule for the Documents tab) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_multiple: number

  /** Document must be provided */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_mandatory: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
