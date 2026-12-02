import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_non_chargeable',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MNonChargeable extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public is_active: number
}
