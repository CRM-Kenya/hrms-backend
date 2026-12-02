import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'emp_other_deductions',
  timestamps: false,
})
export class EmpOtherDeductions extends CommonModel {
  @Column
  deductions_type!: string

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

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @BelongsTo(() => Employee)
  public employee: Employee

}
