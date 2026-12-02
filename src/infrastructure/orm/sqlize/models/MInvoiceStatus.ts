import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Invoice } from './Invoice';

@Table({ tableName: 'm_invoice_status',
  schema: CRM_SCHEMA, timestamps: false })
export class MInvoiceStatus extends CommonModelMasters {
  @Column
  name: string

  @Column
  public is_active: number

  @HasMany(() => Invoice)
  invoice: Invoice[];
}
