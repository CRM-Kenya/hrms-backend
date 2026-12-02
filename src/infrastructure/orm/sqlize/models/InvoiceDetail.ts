import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { ProjectMilestone } from './ProjectMilestone'
import { Invoice } from './Invoice'

@Table({
  tableName: 'invoice_details',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class InvoiceDetail extends CommonModelMasters {
  @ForeignKey(() => Invoice)
  @Column
  invoice_id!: number
  @ForeignKey(() => ProjectMilestone)
  @Column
  stage_name!: string

  @Column
  invoice_percentage: number

  @Column
  amount: number

  @Column
  amount_ex_vat: number

  @Column
  amount_in_vat: number

  @Column
  vat_percentage: string

  @Column
  final_amt_inc_vat: number

  @Column
  discount: number

  @Column
  remarks: string

  @Column
  is_active: number
}
