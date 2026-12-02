import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MState } from './MState'

@Table({
  tableName: 'm_city',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MCity extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public code: string

  @Column
  public state_id: number

  @Column
  public is_active: number

  @BelongsTo(() => MState, 'state_id')
  public state: MState
}
