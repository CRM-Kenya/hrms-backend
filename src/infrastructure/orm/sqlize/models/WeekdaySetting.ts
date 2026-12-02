import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({ tableName: 'weekdays_setting',
  schema: CRM_SCHEMA, timestamps: false })
export class WeekdaySetting extends CommonModelMasters {
  @Column
  week_start_on: string

  @Column
  working_days: number
  
  @Column
  public is_active: number
}
