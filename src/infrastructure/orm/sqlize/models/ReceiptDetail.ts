import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Column,
  ForeignKey,
  Table,
  BelongsTo,
} from 'sequelize-typescript'
import { Receipt } from './Receipt'
import { CommonModel } from '../commonModel'
import { Invoice } from './Invoice'
import { Customer } from './Customer'
import { MServiceLine } from './MServiceLine'
import { MServiceType } from './MServiceType'

@Table({
  tableName: 'receipt_details',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class ReceiptDetail extends CommonModel {
  @ForeignKey(() => Receipt)
  @Column
  receipt_id: number

  @ForeignKey(() => Invoice)
  @Column
  invoice_id: number

  @Column
  invoice_date: string

  @Column
  invoice_no: string

  @Column
  invoice_type: string

  @Column
  invoice_amount: number

  @Column
  paid_amount: number

  @Column
  applied_amount: number

  @Column
  rem_amount: number

  @Column
  total_net_amount: number

  @Column
  project_date: string

  @ForeignKey(() => MServiceType)
  @Column
  service_type_id: number

  @ForeignKey(() => MServiceLine)
  @Column
  service_line_id: number

  @Column
  project_code: string

  @Column
  project_name: string

  @Column
  project_in_charge: string

  @Column
  status: string

  @Column
  client_relation: string

  @Column
  project_partner: string

  @Column
  agreed_fees: number

  @Column
  audit_year: number

  @ForeignKey(() => Customer)
  @Column
  client_id: number

  @Column
  doc_date: string

  @Column
  start_date: string

  @Column
  end_date: string

  @Column
  doc_no: string

   @Column
  is_active: number

  
  @BelongsTo(() => Customer, { foreignKey: 'client_id' })
  client: Customer

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  serviceLine: MServiceLine

  @BelongsTo(() => MServiceType, { foreignKey: 'service_type_id' })
  serviceType: MServiceType

  @BelongsTo(() => Invoice, { foreignKey: 'invoice_id' })
  invoice: Invoice

  @BelongsTo(() => Receipt, { foreignKey: 'receipt_id' })
  receipt: Receipt
  
  // @BelongsTo(() => Employee, {
  //   foreignKey: 'created_by',
  //   as: 'createdBy',
  // })
  // public createdBy: Employee
}

export default ReceiptDetail
