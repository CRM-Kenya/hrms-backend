import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Employee } from './Employee'

/**
 * B106 - HRMS Settings
 * Comment timeline for any HR record ("Add and view all comments" on requisitions, exit activities ...).
 */
@Table({
  tableName: 'hr_comments',
  timestamps: true,
  underscored: true,
})
export class HrComment extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Business table name */
  @Column({ type: DataType.STRING(50), allowNull: false })
  entity_type: string

  /** Record id */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  entity_id: number

  /** Author */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Comment text */
  @Column({ type: DataType.TEXT, allowNull: false })
  comment: string

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.DATE, allowNull: true })
  updated_at: Date | null

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee
}
