import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_client_category',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MClientCategory extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public is_active: number
}
