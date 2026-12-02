import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { CommonModelMasters } from '@/infrastructure/orm/sqlize/commonModel'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { MState } from './MState'

@Table({
  tableName: 'm_countries',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MCountries extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @Column
  public std_code: string

  @Column
  public is_active: number

  @HasMany(() => MState)
  public states: MState
}
