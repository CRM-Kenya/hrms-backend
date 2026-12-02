import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { CreditNote } from './CreditNote'

@Table({
  tableName: 'assign_credit_note_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignCreditNoteAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => CreditNote)
  @Column({ primaryKey: true })
  credit_note_id!: number

  @Column
  path: string

  @BelongsTo(() => CreditNote, { foreignKey: 'credit_note_id' })
  creditNoteAttach!: CreditNote
}
