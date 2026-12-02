import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  DataType,
  AllowNull,
  Default,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_currency',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Currency extends CommonModelMasters {
  @AllowNull(false)
  @Column({ type: DataType.STRING(10) })
  currency_code: string

  @AllowNull(false)
  @Column({ type: DataType.STRING(100) })
  currency_name: string

  @Column(DataType.STRING(10))
  symbol: string

  @Default(null)
  @Column(DataType.DECIMAL(10, 4))
  exchange_rate: number

  @Default(DataType.NOW)
  @Column(DataType.DATE)
  last_update: Date

  @Column
  public is_active: number
}
