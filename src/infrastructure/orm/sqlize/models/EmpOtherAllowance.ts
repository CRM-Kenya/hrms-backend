import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'emp_other_allowance',
  timestamps: false,
})
export class EmpOtherAllowance extends CommonModel {
  @Column
  allowance_type!: string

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
