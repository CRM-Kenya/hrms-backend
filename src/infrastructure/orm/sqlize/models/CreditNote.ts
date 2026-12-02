import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo, HasMany } from 'sequelize-typescript'
import { Organization } from './Organization'
import { Invoice } from './Invoice'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { AssignCreditNoteAttachment } from './AssignCreditNoteAttachment'
import { MInvoiceApprovalStatus } from './MInvoiceApprovalStatus'

@Table({
  tableName: 'credit_note',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class CreditNote extends CommonModel {
  @ForeignKey(() => Organization)
  @Column
  organization_id!: number

  @ForeignKey(() => Invoice)
  @Column
  invoice_id!: number

  @Column
  out_of_pocket_remarks?: string

  @Column
  credit_amount!: number

  @Column
  creditNoteNumber: string

  @Column
  tax_per?: string

  @Column
  tax_amount?: number

  @Column
  out_of_pocket_amount?: number

  @Column
  total_amount!: number

  @Column
  remarks?: string

  @Column
  tally_remarks?: string

  @Column
  detail_remarks?: string

  @Column
  amt_excluded_vat?: number

  @Column
  narration?: string

  @Column
  credit_note_date!: string

  @Column
  send_for_approval?: number

  @Column
  send_for_approval_at?: string

  @ForeignKey(() => Employee)
  @Column
  approved_by?: number

  @Column
  approved_at?: string

  @Column
  rejected_at?: string

  @ForeignKey(() => Employee)
  @Column
  rejected_by?: number

  @Column
  reason?: string

  @Column
  is_approved?: number

  @Column
  is_ready?: number

  @Column
  is_ready_at?: string

  @ForeignKey(() => Employee)
  @Column
  is_ready_by?: number

  @ForeignKey(() => MInvoiceApprovalStatus)
  @Column
  approval_status_id?: number

  @ForeignKey(() => Employee)
  @Column
  lock_by: number

  @Column
  public lock_at: string

  @ForeignKey(() => Employee)
  @Column
  unlock_by: number

  @Column
  public unlock_at: string

  @Column
  lock: number

  @Column({
    allowNull: false,
    defaultValue: true,
  })
  is_active!: number

  @Column
  currency_id: number

  @Column
  exchange_rate: string

  @Column
  exchange_rate_id: number

  @Column
  credit_amount_kes: string

  @Column
  total_amount_kes: string

  @BelongsTo(() => Organization)
  organization!: Organization

  @BelongsTo(() => Invoice)
  invoice!: Invoice

  @HasMany(() => AssignCreditNoteAttachment)
  creditNoteAttach: AssignCreditNoteAttachment[]

  @BelongsTo(() => Employee, {
    foreignKey: 'approved_by',
    as: 'approved',
  })
  public approved: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdBy',
  })
  public createdBy: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'rejected_by',
    as: 'rejected',
  })
  public rejected: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'is_ready_by',
    as: 'isReadyBy',
  })
  public isReadyBy: Employee

  @BelongsTo(() => MInvoiceApprovalStatus, {
    foreignKey: 'approval_status_id',
    as: 'approvalStatus',
  })
  public approvalStatus?: MInvoiceApprovalStatus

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
}
