import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

/** B306 Whistleblowing: an employee designated to read and work on the reports (of one organization, or of all when it is empty) */
@Table({ tableName: 'hr_whistleblowing_handlers', timestamps: true, underscored: true })
export class HrWhistleblowingHandler extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** 1 active, 2 removed */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', constraints: false })
  employee: Employee
}
