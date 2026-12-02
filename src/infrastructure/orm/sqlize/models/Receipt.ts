import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Column,
  HasMany,
  Table,
  Model,
  BelongsTo,
  ForeignKey,
} from 'sequelize-typescript'
import { ReceiptDetail } from './ReceiptDetail' // Import the associated model
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { MPayment_Types } from './MPayment_Types'
import { Organization } from './Organization'
import { MBanks } from './MBanks'
import { Invoice } from './Invoice'
import { Customer } from './Customer'
import { Currency } from './Currency'
import { CurrencyExchangeRate } from './CurrencyExchangeRate'

@Table({
  tableName: 'receipts',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class Receipt extends CommonModel {
  @Column
  receipt_no: string

  @Column
  receipt_type: string

  @ForeignKey(() => Organization)
  @Column
  organization_id: number

  @Column
  org_bank_id: number

  @Column
  remarks: string

  @Column
  tally_remarks: string

  @ForeignKey(() => MPayment_Types)
  @Column
  payment_type_id: number

  @ForeignKey(() => MBanks)
  @Column
  bank_id: number

  @Column
  cheque_no: string

  @Column
  transfer_account_number: string

  @Column
  value_date: string

  @Column
  amount: number

  @Column
  rate: number

  @Column
  converted_amt: number

  @Column
  remaining_amt: number

  @Column
  is_active: number

  @ForeignKey(() => Employee)
  @Column
  lock_by: number

  @Column
  public lock_at: string

  @ForeignKey(() => Employee)
  @Column
  unlock_by: number

  @Column
  public unlock_at: string

  @Column
  lock: number

  @ForeignKey(() => Customer)
  @Column
  received_by:number

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  public createdByEmployee: Employee

  @BelongsTo(() => MPayment_Types)
  public paymentType: MPayment_Types

  @BelongsTo(() => Organization, { foreignKey: 'organization_id' })
  public organization: Organization

  @BelongsTo(() => MBanks, { foreignKey: 'bank_id' })
  public bank: MBanks

  @BelongsTo(() => MBanks, { foreignKey: 'org_bank_id' })
  public orgBank: MBanks

  @BelongsTo(() => Customer, { foreignKey: 'received_by' })
  public customer: Customer

  @HasMany(() => ReceiptDetail)
  receiptDetails: ReceiptDetail[]

   @BelongsTo(() => Employee, {
    foreignKey: 'lock_by',
    as: 'lockByEmployee',
  })
  public lockByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'unlock_by',
    as: 'unlockByEmployee',
  })
  public unlockByEmployee: Employee

   @ForeignKey(() => Currency)
  @Column
  currency_id!: number

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency

  @ForeignKey(() => CurrencyExchangeRate)
  @Column
  exchange_rate_id!: number

  @BelongsTo(() => CurrencyExchangeRate, 'exchange_rate_id')
  exchangeRate: CurrencyExchangeRate

  @Column
  exchange_rate!: string
}

export default Receipt
