import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_contact_designation',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ContactDesignation extends CommonModelMasters {
  @Column({
    allowNull: false,
    type: 'VARCHAR(50)',
  })
  name: string

  @Column
  public is_active: number
}
