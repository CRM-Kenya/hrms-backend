import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Customer } from './Customer'

@Table({ tableName: 'm_group',
  schema: CRM_SCHEMA, timestamps: false })
export class Group extends CommonModelMasters {
  @Column
  name: string

  @Column
  contact_name: string

  @Column
  email_id: string

  @Column
  mobile_number: string

  @Column
  address: string

  @Column
  public is_active: number
  @HasMany(() => Customer)
  customers: Customer[];
}
