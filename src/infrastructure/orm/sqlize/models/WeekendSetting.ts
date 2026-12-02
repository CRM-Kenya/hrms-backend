import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { WeekdaySetting } from './WeekdaySetting'

@Table({ tableName: 'weekends_setting',
  schema: CRM_SCHEMA, timestamps: false })
export class WeekendSetting extends CommonModelMasters {
  @Column
  name: string

  @Column
  weekday_id: number

  @Column
  public is_active: number

  @BelongsTo(() => WeekdaySetting, { foreignKey: 'weekday_id' })
  public weekdaySetting: WeekdaySetting
}
