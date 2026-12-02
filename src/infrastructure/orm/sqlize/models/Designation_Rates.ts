import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Designation } from './Designation'
import { Currency } from './Currency'

@Table({
  tableName: 'designation_rates',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Designation_Rates extends CommonModelMasters {
  @ForeignKey(() => Designation)
  @Column
  public designation_id: number

  @ForeignKey(() => Currency)
  @Column
  public currency_id: number

  @Column
  public hourly?: string

  @Column
  public monthly?: string

  @Column
  public weekly?: string

  @BelongsTo(() => Designation, { foreignKey: 'designation_id' })
  public designation: Designation

  @BelongsTo(() => Currency, { foreignKey: 'currency_id' })
  public currency: Currency
}
