import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Invoice } from './Invoice'

@Table({
  tableName: 'assign_invoice_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignInvoiceAttachment extends CommonModelMasters {
  @Column({ primaryKey: true, autoIncrement: true })
  id!: number

  @ForeignKey(() => Invoice)
  @Column
  invoice_id!: number

  @Column
  path: string

  @BelongsTo(() => Invoice, { foreignKey: 'invoice_id' })
  invoiceAttach!: Invoice
}
