import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MCountries } from './MCountries'

@Table({
  tableName: 'm_banks',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MBanks extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string
  
  @Column
  swift_code: string

  @ForeignKey(() => MCountries)
  @Column
  public country_id: number

  @Column
  is_active?: number

  @BelongsTo(() => MCountries, 'country_id')
  public country: MCountries
}
