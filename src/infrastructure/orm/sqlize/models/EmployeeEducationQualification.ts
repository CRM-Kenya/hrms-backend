import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo, DataType } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { AssignEmployeeAttachment } from './AssignEmployeeAttachment'

@Table({
  tableName: 'employee_education_qualifications',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class EmployeeEducationQualification extends CommonModel {
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  public employee_id!: number

  @Column({ type: DataType.STRING })
  public school?: string

  @Column({ type: DataType.STRING })
  public course?: string

  @Column({ type: DataType.STRING })
  public degree?: string

  @Column({ type: DataType.STRING })
  public grade?: string

  @Column({ type: DataType.DATEONLY })
  public start_date?: Date

  @Column({ type: DataType.DATEONLY })
  public end_date?: Date

  @Column({ type: DataType.TEXT })
  public comment?: string

  @Column({ type: DataType.TEXT })
  public proof_path?: string

  @ForeignKey(() => AssignEmployeeAttachment)
  @Column({ type: DataType.INTEGER.UNSIGNED })
  public attachment_id?: number

  @Column({ type: DataType.TINYINT, defaultValue: 1 })
  public is_active?: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  public employee!: Employee

  @BelongsTo(() => AssignEmployeeAttachment, { foreignKey: 'attachment_id', as: 'attachment' })
  public attachment?: AssignEmployeeAttachment
}
