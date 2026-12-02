import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_payment_types',
  schema: CRM_SCHEMA,
})
export class MPayment_Types extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public is_active: number
}
