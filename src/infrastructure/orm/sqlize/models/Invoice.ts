import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  Table,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Contact } from './Contact'
import { CreditNote } from './CreditNote'
import { Currency } from './Currency'
import { Customer } from './Customer'
import { Employee } from './Employee'
import { InvoiceDetail } from './InvoiceDetail'
import { MBanks } from './MBanks'
import { MInvoiceStatus } from './MInvoiceStatus'
import { MProjectStatus } from './MProjectStatus'
import { MServiceLine } from './MServiceLine'
import { MServiceType } from './MServiceType'
import { Organization } from './Organization'
import { Project } from './Project'
import ReceiptDetail from './ReceiptDetail'
import { CurrencyExchangeRate } from './CurrencyExchangeRate'
import { Organization_Bank_Details } from './Organization_Bank_Details'
import { AssignInvoiceAttachment } from './AssignInvoiceAttachment'
import { MInvoiceApprovalStatus } from './MInvoiceApprovalStatus'

@Table({
  tableName: 'invoice',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Invoice extends CommonModel {
  @ForeignKey(() => Project)
  @Column
  project_id!: number

  @ForeignKey(() => Organization)
  @Column
  organization_id!: number

  @Column
  invoice_type!: string

  @Column
  invoice_no!: string

  @ForeignKey(() => Organization_Bank_Details)
  @Column
  deposit_bank_id!: number

  @ForeignKey(() => Currency)
  @Column
  currency_id!: number

  @ForeignKey(() => CurrencyExchangeRate)
  @Column
  exchange_rate_id!: number

  @Column
  exchange_rate!: string

  @Column(DataType.TEXT)
  particulars!: string

  @Column(DataType.TEXT)
  tally_particulars!: string

  @Column(DataType.TEXT)
  out_of_pocket_remarks!: string

  @Column
  total_amount!: number

  @Column
  total_vat_amount!: number

  @Column
  total_amt_inc_vat!: number

  @Column
  total_amt_ex_vat!: number

  @Column
  paid_amount!: number

  @Column
  discount_percentage!: number

  @Column
  vat_percentage!: string

  @Column
  discount_amount!: number

  @Column
  discount_vat_amount!: number

  @Column
  total_net_amount!: number

  @Column
  total_net_amount_kes!: number

  @Column
  approval_status_id!: number

  @Column
  total_amt_out_of_pocket!: number

  @ForeignKey(() => MInvoiceStatus)
  @Column
  payment_status_id!: number

  @ForeignKey(() => Employee)
  @Column
  project_in_charge_id!: number

  @ForeignKey(() => Employee)
  @Column
  project_partner_id!: number

  @ForeignKey(() => MServiceLine)
  @Column
  service_line_id!: number

  @ForeignKey(() => MServiceType)
  @Column
  service_type_id!: number

  @ForeignKey(() => MProjectStatus)
  @Column
  project_status_id!: number

  @Column
  agreed_fees!: string

  @ForeignKey(() => Customer)
  @Column
  client_name_id!: number

  @ForeignKey(() => Contact)
  @Column
  client_related_contact_id!: number

  @Column(DataType.STRING)
  vat_registeration_no!: string

  @Column
  is_printable: number

  @Column
  printable_name: string

  @Column
  is_active: number

  @ForeignKey(() => Employee)
  @Column
  deleted_by: number

  @Column
  public deleted_at: Date

  @ForeignKey(() => Employee)
  @Column
  lock_by: number

  @Column
  public lock_at: Date

  @ForeignKey(() => Employee)
  @Column
  unlock_by: number

  @Column
  public unlock_at: Date

  @Column
  lock: number

  @Column
  send_for_approval: number

  @Column
  approved_by: number
  @Column
  approved_at: Date
  @Column
  rejected_at: Date
  @Column
  rejected_by: number
  @Column
  reason: string
  @Column
  is_ready: number

  @Column
  is_approved: number

  @Column
  is_ready_by: number

  @BelongsTo(() => Employee, {
    foreignKey: 'deleted_by',
    as: 'deletedByEmployee',
  })
  public approvedByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'lock_by',
    as: 'lockByEmployee',
  })
  public lockByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'unlock_by',
    as: 'unlockByEmployee',
  })
  public unlockByEmployee: Employee

  @BelongsTo(() => Project, 'project_id')
  project: Project

  @BelongsTo(() => Organization, 'organization_id')
  organization: Organization

  @BelongsTo(() => Organization_Bank_Details, 'deposit_bank_id')
  depositBank: Organization_Bank_Details

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency

  @BelongsTo(() => CurrencyExchangeRate, 'exchange_rate_id')
  exchangeRate: CurrencyExchangeRate

  @BelongsTo(() => Employee, {
    foreignKey: 'project_in_charge_id',
    as: 'projectIncharge',
  })
  projectIncharge: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'project_partner_id',
    as: 'projectPartner',
  })
  projectPartner: Employee

  @BelongsTo(() => MServiceLine, 'service_line_id')
  serviceLine: MServiceLine

  @BelongsTo(() => MServiceType, 'service_type_id')
  serviceType: MServiceType

  @BelongsTo(() => MProjectStatus, 'project_status_id')
  projectStatus: MProjectStatus

  @BelongsTo(() => MInvoiceStatus, {
    foreignKey: 'payment_status_id',
    as: 'paymentStatus',
  })
  paymentStatus: MInvoiceStatus

  @BelongsTo(() => Customer, {
    foreignKey: 'client_name_id',
    as: 'clientName',
  })
  clientName: Customer

  @BelongsTo(() => MInvoiceApprovalStatus, {
    foreignKey: 'approval_status_id',
    as: 'approvalStatus',
  })
  approvalStatus: MInvoiceApprovalStatus

  @BelongsTo(() => Contact, {
    foreignKey: 'client_related_contact_id',
    as: 'clientRelatedContact',
  })
  clientRelatedContact: Contact

  @HasMany(() => InvoiceDetail)
  invoiceDetails: InvoiceDetail[]

  @HasMany(() => ReceiptDetail)
  receiptDetail: ReceiptDetail[]

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdBy',
  })
  public createdByEmployee: Employee

  @HasMany(() => CreditNote)
  creditNotes: CreditNote[]

  @HasMany(() => AssignInvoiceAttachment)
  invoiceAttach: AssignInvoiceAttachment[]
}
