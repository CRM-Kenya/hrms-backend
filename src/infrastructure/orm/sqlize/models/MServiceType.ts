import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Column,
  Table,
  BelongsTo,
  ForeignKey,
  HasMany,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MServiceLine } from './MServiceLine'
import { ServiceLineIncharge } from './ServiceLineIncharge'

@Table({
  tableName: 'm_servicetype',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MServiceType extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @ForeignKey(() => MServiceLine)
  @Column
  service_line_id?: number

  @Column
  public is_active: number

  @BelongsTo(() => MServiceLine)
  public serviceLine: MServiceLine

  @HasMany(() => ServiceLineIncharge)
  incharges: ServiceLineIncharge[]
}
