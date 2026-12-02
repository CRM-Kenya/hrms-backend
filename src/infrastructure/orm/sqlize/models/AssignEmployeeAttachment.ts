import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { Employee } from './Employee'
import { CommonModelMasters } from '../commonModel'
import { MEmployeeDocumentType } from './MEmployeeDocumentType'

@Table({
  tableName: 'assign_employee_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignEmployeeAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => Employee)
  @Column({ primaryKey: true })
  employee_id!: number

  @Column
  path: string

  @Column
  attach_for?: string

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  employees!: Employee

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Upload type (Address Proof, KRA PIN, CV ...) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  document_type_id: number | null

  /** Original file name */
  @Column({ type: DataType.STRING(255), allowNull: true })
  file_name: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  updated_at: Date | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  updated_by: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date | null

  /** Document verification status */
  @Column({ type: DataType.ENUM('pending', 'verified', 'rejected'), allowNull: false, defaultValue: 'pending' })
  verification_status: 'pending' | 'verified' | 'rejected'

  /** Employee who verified / rejected the document */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  verified_by: number | null

  /** Verification time */
  @Column({ type: DataType.DATE, allowNull: true })
  verified_at: Date | null

  /** Reason for rejection / verification note */
  @Column({ type: DataType.STRING(500), allowNull: true })
  verification_remarks: string | null

  @BelongsTo(() => MEmployeeDocumentType, 'document_type_id')
  document_type: MEmployeeDocumentType

  @BelongsTo(() => Employee, { foreignKey: 'verified_by', as: 'verifier' })
  verifier: Employee
}
