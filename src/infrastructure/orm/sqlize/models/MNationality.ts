import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { CommonModelMasters } from '@/infrastructure/orm/sqlize/commonModel'
import { BelongsTo, Column, Table } from 'sequelize-typescript'
import { Contact } from './Contact'

@Table({
  tableName: 'm_nationality',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MNationality extends CommonModelMasters {
  @Column
  public name: string
  @Column
  public order_by: number
  @Column
  public is_active: number

  @BelongsTo(() => Contact, 'nationality_id')
  public contact: Contact
}
