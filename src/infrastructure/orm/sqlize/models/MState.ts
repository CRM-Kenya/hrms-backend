import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table, BelongsTo, ForeignKey } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MCountries } from './MCountries'

@Table({
  tableName: 'm_state',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MState extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @ForeignKey(() => MCountries)
  @Column
  public country_id: number

  @Column
  public is_active: number

  @BelongsTo(() => MCountries, 'country_id')
  public country: MCountries
}
