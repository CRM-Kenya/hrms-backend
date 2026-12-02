import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_disbursement',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Disbursement extends CommonModelMasters {
  @Column
  name: string

  @Column
  base_price: number

  @Column
  is_doc_required: number

  @Column
  public is_active: number
}
