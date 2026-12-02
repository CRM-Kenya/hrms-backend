import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Allowance } from './Allowance'
import { Currency } from './Currency'
import { EmployeesHistory } from './EmployeesHistory'

@Table({
  tableName: 'emp_salary_details_history',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class EmpSalaryDetailsHistory extends CommonModelMasters {
  @Column
  amount!: number

  @ForeignKey(() => Currency)
  @Column
  currency_id!: number

  @ForeignKey(() => Allowance)
  @Column
  allowance_id!: number

  @Column
  emp_id!: number

  @ForeignKey(() => EmployeesHistory)
  @Column
  emp_history_id!: number

  @BelongsTo(() => Allowance)
  public allowance: Allowance

  @BelongsTo(() => Currency)
  public currency: Currency

  @BelongsTo(() => EmployeesHistory)
  public employeesHistory: EmployeesHistory
}
