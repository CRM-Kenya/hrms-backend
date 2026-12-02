import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { AssignEmployeeAttachment } from './AssignEmployeeAttachment'
import { Employee } from './Employee'

/**
 * B102 - Employee Module Enhancements
 * CV Details > Educational Qualifications (multiple per employee).
 */
@Table({
  tableName: 'employee_education',
  timestamps: true,
  underscored: true,
})
export class EmployeeEducation extends CommonModel {
  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** School / institution */
  @Column({ type: DataType.STRING(200), allowNull: false })
  school: string

  /** Course */
  @Column({ type: DataType.STRING(200), allowNull: false })
  course: string

  /** [PENDING CONFIRMATION] Degree (dropdown; option list pending clarification) */
  @Column({ type: DataType.STRING(100), allowNull: false })
  degree: string

  /** [PENDING CONFIRMATION] Grade (dropdown; option list pending clarification) */
  @Column({ type: DataType.STRING(50), allowNull: true })
  grade: string | null

  /** Start date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  start_date: string

  /** End date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  end_date: string

  /** Comment */
  @Column({ type: DataType.TEXT, allowNull: true })
  comment: string | null

  /** Proof of Qualification upload */
  @ForeignKey(() => AssignEmployeeAttachment)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  attachment_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => AssignEmployeeAttachment, 'attachment_id')
  attachment: AssignEmployeeAttachment
}
