import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo, DataType } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

/**
 * B102 - Employee Module Enhancements
 * CV Details > Experience (multiple per employee).
 */
@Table({
  tableName: 'employee_experience',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class EmployeeExperience extends CommonModel {
  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  public employee_id!: number

  /** Employer */
  @Column({ type: DataType.STRING(200), allowNull: false })
  public employer: string

  /** Position */
  @Column({ type: DataType.STRING(150), allowNull: false })
  public position: string

  /** Employer location / address */
  @Column({ type: DataType.TEXT, allowNull: false })
  public employer_address: string

  /** I currently work here */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  public is_current: number

  /** Start date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  public start_date: string

  /** End date (NULL when current) */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  public end_date: string | null

  /** Employer phone incl. dial code */
  @Column({ type: DataType.STRING(20), allowNull: true })
  public employer_phone: string | null

  /** Employer e-mail */
  @Column({ type: DataType.STRING(150), allowNull: true })
  public employer_email: string | null

  /** Reason for leaving */
  @Column({ type: DataType.TEXT, allowNull: true })
  public reason_for_leaving: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  public is_active: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  public employee!: Employee
}
