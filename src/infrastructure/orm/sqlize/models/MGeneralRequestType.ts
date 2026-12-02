import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_gen_request_type',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MGeneralRequestType extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public icon: string

  @Column
  public is_active: number
}
