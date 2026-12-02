import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Proposal } from './Proposal'

@Table({
  tableName: 'assign_proposal_irc_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignProposalIrcAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => Proposal)
  @Column({ primaryKey: true })
  proposal_id!: number

  @Column
  path: string

  @Column
  doc_for: string

  @BelongsTo(() => Proposal, { foreignKey: 'proposal_id' })
  proposal!: Proposal
}
