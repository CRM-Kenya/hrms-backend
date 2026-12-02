import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, CreatedAt, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Currency } from './Currency'

@Table({
  tableName: 'currency_exchange_rates',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class CurrencyExchangeRate extends CommonModelMasters {
  @ForeignKey(() => Currency)
  @Column
  public base_currency_id: number

  @ForeignKey(() => Currency)
  @Column
  public currency_id: number

  @Column
  public exchange_rate: number

  @Column
  public created_by: number

  @Column(DataType.NOW)
  @CreatedAt
  public created_at: Date

  @BelongsTo(() => Currency, { foreignKey: 'base_currency_id', as: 'base_currency' })
  public base_currency: Currency


  @BelongsTo(() => Currency, { foreignKey: 'currency_id', as: 'currency' })
  public currency: Currency
}
