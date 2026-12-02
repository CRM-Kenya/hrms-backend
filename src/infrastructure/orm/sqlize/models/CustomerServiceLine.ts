import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Customer } from './Customer'
import { MServiceLine } from './MServiceLine'

@Table({
  tableName: 'customer_service_line',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class CustomerServiceLine extends CommonModelMasters {
  @ForeignKey(() => Customer)
  @Column
  customer_id: number

  @ForeignKey(() => MServiceLine)
  @Column
  service_line_id: number

  @BelongsTo(() => MServiceLine)
  public serviceLine: MServiceLine

  @BelongsTo(() => Customer)
  public customer: Customer
}
