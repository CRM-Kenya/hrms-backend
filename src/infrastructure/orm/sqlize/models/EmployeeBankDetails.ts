import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Currency } from './Currency'
import { MBanks } from './MBanks'
import { Employee } from './Employee'

@Table({
  tableName: 'employee_bank_details',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class EmployeeBankDetails extends CommonModel {
  @Column
  account_no!: string

  @Column
  bank_branch!: string

  @Column
  bank_branch_code!: string

  @ForeignKey(() => Currency)
  @Column
  emp_currency_id!: number

  @ForeignKey(() => MBanks)
  @Column
  bank_id!: number

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @BelongsTo(() => MBanks)
  public banks: MBanks

  @BelongsTo(() => Currency)
  public currency: Currency

  @BelongsTo(() => Employee)
  public employee: Employee
}
