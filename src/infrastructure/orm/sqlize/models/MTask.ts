import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table, BelongsTo, ForeignKey } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MSubServiceType } from './MSubServiceType'

@Table({
  tableName: 'm_tasks',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MTask extends CommonModelMasters {
  @Column
  public name: string

  @ForeignKey(() => MSubServiceType)
  @Column
  sub_servicetype_id?: number

  @Column
  public is_active: number

  @BelongsTo(() => MSubServiceType)
  public subServiceType: MSubServiceType
}
