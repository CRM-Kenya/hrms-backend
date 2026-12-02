import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { CommonModelMasters } from '@/infrastructure/orm/sqlize/commonModel'
import { Column, Table } from 'sequelize-typescript'

@Table({
  tableName: 'm_location',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MLocation extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @Column
  public country_code: string

  @Column
  public calendar_type: string

  @Column
  public location_type: string

  @Column
  public is_active: number
}
