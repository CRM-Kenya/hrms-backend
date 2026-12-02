import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { WardrobeLoan } from './WardrobeLoan'

@Table({
  tableName: 'wardrobe_loan_payment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class WardrobeLoanPayment extends CommonModel {
 
  @Column
  amount!: string

  @Column
  remaining_amt!: string

  @Column
  remaining_installment!: string

  @Column
  effective_month!: string

  @Column
  effective_date!: string

  @Column
  public is_active: number

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @ForeignKey(() => WardrobeLoan)
  @Column
  wardrobe_loan_id!: number

  @BelongsTo(() => Employee)
  public employee: Employee


  @BelongsTo(() => WardrobeLoan)
  public wardrobeLoan: WardrobeLoan

}
