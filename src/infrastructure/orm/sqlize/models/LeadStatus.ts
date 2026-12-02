import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { SalesLead } from './SalesLead';

@Table({ tableName: 'm_leadstatus',
  schema: CRM_SCHEMA, timestamps: false })
export class LeadStatus extends CommonModelMasters {
  @Column
  name: string

  @Column
  public is_active: number

  @HasMany(() => SalesLead)
  salesleads: SalesLead[];
}
