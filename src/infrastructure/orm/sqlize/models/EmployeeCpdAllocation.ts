import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

/** B301 Training Management: the CPD hours an employee has to earn in a year, and the hours earned so far */
@Table({ tableName: 'employee_cpd_allocations', timestamps: true, underscored: true })
export class EmployeeCpdAllocation extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.SMALLINT, allowNull: false })
  year: number

  @Column({ type: DataType.DECIMAL(6, 2), allowNull: false, defaultValue: 0 })
  required_hours: number

  @Column({ type: DataType.DECIMAL(6, 2), allowNull: false, defaultValue: 0 })
  earned_hours: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', constraints: false })
  employee: Employee
}
