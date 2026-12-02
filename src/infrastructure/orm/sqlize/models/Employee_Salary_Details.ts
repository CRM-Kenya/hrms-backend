import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Allowance } from './Allowance'
import { Currency } from './Currency'
import { Employee } from './Employee'

@Table({
  tableName: 'employee_salary_details',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Employee_Salary_Details extends CommonModel {
  @Column
  amount!: number
  @ForeignKey(() => Currency)
  @Column
  currency_id!: number
  @ForeignKey(() => Allowance)
  @Column
  allowance_id!: number

  @ForeignKey(() => Employee)
  @Column
  emp_id!: number
  @BelongsTo(() => Allowance)
  public allowance: Allowance
  @BelongsTo(() => Currency)
  public currency: Currency

  @BelongsTo(() => Employee)
  public employee: Employee
}
