import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo, DataType } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { AssignEmployeeAttachment } from './AssignEmployeeAttachment'

/**
 * B102 - Employee Module Enhancements
 * Certifications, Trainings and Professional Qualifications (multiple per employee).
 */
@Table({
  tableName: 'employee_certifications',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class EmployeeCertification extends CommonModel {
  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  public employee_id!: number

  /** Institution / body */
  @Column({ type: DataType.STRING(200), allowNull: false })
  public institution: string

  /** Course name */
  @Column({ type: DataType.STRING(200), allowNull: false })
  public course_name: string

  /** License name */
  @Column({ type: DataType.STRING(200), allowNull: true })
  public license_name: string | null

  /** Issuing body */
  @Column({ type: DataType.STRING(200), allowNull: true })
  public issuing_body: string | null

  /** Start date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  public start_date: string

  /** End date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  public end_date: string | null

  /** Proof of Training upload (local path / S3 key) */
  @Column({ type: DataType.TEXT, allowNull: true })
  public proof_path?: string

  /** Proof of Training attachment FK */
  @ForeignKey(() => AssignEmployeeAttachment)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  public attachment_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  public is_active: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  public employee!: Employee

  @BelongsTo(() => AssignEmployeeAttachment, { foreignKey: 'attachment_id', as: 'attachment' })
  public attachment?: AssignEmployeeAttachment
}
