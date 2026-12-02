import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Department } from './Department'
import { Employee } from './Employee'
import { EmployeeGroupMember } from './EmployeeGroupMember'

/**
 * B103 - System Control
 * Employee Group master (HRIS > Create Group). Used as a target for announcements, surveys, notifications and exit-activity assignment.
 */
@Table({
  tableName: 'm_employee_group',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class MEmployeeGroup extends CommonModel {
  /** Group name */
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** Group description */
  @Column({ type: DataType.STRING(500), allowNull: true })
  description: string | null

  /** Owning department */
  @ForeignKey(() => Department)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  department_id: number | null

  /** [PENDING CONFIRMATION] Group type (list of allowed values pending clarification) */
  @Column({ type: DataType.STRING(50), allowNull: true })
  group_type: string | null

  /** Group supervisor */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  supervisor_id: number | null

  /** Group leader */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  group_leader_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Department, 'department_id')
  department: Department

  @BelongsTo(() => Employee, 'supervisor_id')
  supervisor: Employee

  @BelongsTo(() => Employee, 'group_leader_id')
  group_leader: Employee

  @HasMany(() => EmployeeGroupMember, 'group_id')
  employee_group_members: EmployeeGroupMember[]
}
