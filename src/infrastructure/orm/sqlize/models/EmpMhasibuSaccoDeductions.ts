import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'emp_mhasibu_sacco_deductions',
  timestamps: false,
})
export class EmpMhasibuSaccoDeductions extends CommonModel {
  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @Column
  amount!: string

  @Column
  remarks!: string

  @Column
  effective_month!: string

  @Column
  effective_date!: string

  @Column
  public is_active: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', as: 'employee' })
  public employee!: Employee
}
