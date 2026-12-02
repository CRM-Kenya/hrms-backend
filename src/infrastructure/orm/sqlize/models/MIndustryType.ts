import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { SalesLead } from './SalesLead'

@Table({
  tableName: 'm_industry_type',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MIndustryType extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @Column
  public short_code: string

  @Column
  public is_active: number

  @HasMany(() => SalesLead)
  salesleads: SalesLead[]
}
