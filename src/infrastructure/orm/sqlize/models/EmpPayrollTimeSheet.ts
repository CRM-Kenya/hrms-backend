import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'emp_payroll_timesheet',
  timestamps: false,
})
export class EmpPayrollTimeSheet extends CommonModel {
  @Column
  employee_code!: string

  @Column
  total_hrs!: string

  @Column
  total_working_hrs!: string

  @Column
  total_approved_hrs!: string

  @Column
  total_eligible_hrs!: string

  @Column
  remarks!: string

  @Column
  is_active!: number

  @Column
  is_full_approved!: number

  @Column
  effective_month!: string

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @BelongsTo(() => Employee)
  public employee: Employee

}
