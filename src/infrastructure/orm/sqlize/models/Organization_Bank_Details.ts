import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Organization } from './Organization'
import { MBanks } from './MBanks'
import { Currency } from './Currency'

@Table({
  tableName: 'organization_bank_details',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Organization_Bank_Details extends CommonModelMasters {
  @ForeignKey(() => MBanks)
  @Column
  bank_id: number

  @Column
  acc_name: string

  @Column
  acc_no: string

  @Column
  swift_code: string

  @Column
  iban_no: string

  @Column
  branch_name: string

  @Column
  branch_code: string

  @Column
  public is_primary: boolean

  @ForeignKey(() => Organization)
  @Column
  organization_id: number

  @ForeignKey(() => Currency)
  @Column
  currency_id: number

  @BelongsTo(() => MBanks)
  public orgBank: MBanks

  @BelongsTo(() => Currency)
  public currency: Currency
}
