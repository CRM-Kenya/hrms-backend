import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  ForeignKey,
  Table,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Proposal } from './Proposal'

@Table({
  tableName: 'payment_terms',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class PaymentTerm extends CommonModelMasters {
  @ForeignKey(() => Proposal)
  @Column
  proposal_id: number

  @Column
  percentage: number

  @Column
  amount: number

  @Column
  stage_name: string

  @Column
  remarks: string
  @BelongsTo(() => Proposal, 'proposal_id')
  proposal: Proposal
}
