import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Employee } from './Employee'
import { MEmployeeGroup } from './MEmployeeGroup'

/**
 * B103 - System Control
 * Members of an employee group ("pivot for Add Employee").
 */
@Table({
  tableName: 'employee_group_members',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class EmployeeGroupMember extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Employee group */
  @ForeignKey(() => MEmployeeGroup)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  group_id: number

  /** Member employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => MEmployeeGroup, 'group_id')
  group: MEmployeeGroup

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee
}
