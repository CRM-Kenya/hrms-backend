import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/**
 * HRIS > Department Schedules > Work Days Settings.
 * Working days of a week per department or pay grade. A department / pay grade without a row works Monday to Friday.
 */
@Table({
  tableName: 'hr_work_days',
  timestamps: true,
  underscored: true,
})
export class HrWorkDay extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.ENUM('department', 'paygrade'), allowNull: false })
  target_type: 'department' | 'paygrade'

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  target_id: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  monday: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  tuesday: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  wednesday: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  thursday: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  friday: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  saturday: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  sunday: number
}
