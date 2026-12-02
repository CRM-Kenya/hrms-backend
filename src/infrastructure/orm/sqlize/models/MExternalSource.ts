import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_external_source',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MExternalSource extends CommonModelMasters {
  @Column
  public name: string
}
