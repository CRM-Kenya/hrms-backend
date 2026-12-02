import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table, BelongsTo, ForeignKey } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MServiceType } from './MServiceType'

@Table({
  tableName: 'm_sub_servicetype',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MSubServiceType extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @ForeignKey(() => MServiceType)
  @Column
  service_type_id?: number

  @Column
  public is_active: number

  @BelongsTo(() => MServiceType)
  public serviceType: MServiceType
}
