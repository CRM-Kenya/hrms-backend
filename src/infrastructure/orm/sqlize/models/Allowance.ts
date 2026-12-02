import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_allowance',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Allowance extends CommonModelMasters {
  @Column
  allowance: string

  @Column
  base_price: number

  @Column
  public is_active: number
}
