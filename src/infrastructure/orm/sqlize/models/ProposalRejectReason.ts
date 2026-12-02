import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  ForeignKey,
  Table,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Proposal } from './Proposal'
import { MProposalRejectReason } from './MProposalRejectReason'

@Table({
  tableName: 'proposal_reject_reason',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ProposalRejectReason extends CommonModelMasters {
  @ForeignKey(() => Proposal)
  @Column
  public proposal_id: number

  @ForeignKey(() => MProposalRejectReason)
  @Column
  public reason_id: number

  @BelongsTo(() => MProposalRejectReason, {
    foreignKey: 'reason_id',
    as: 'reason',
  })
  public reason: MProposalRejectReason
}

