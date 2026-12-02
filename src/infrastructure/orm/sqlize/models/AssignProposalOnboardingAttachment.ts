import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { CustomerOnboarding } from './CustomerOnboarding'
import { Proposal } from './Proposal'

@Table({
  tableName: 'assign_proposal_onboarding_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignProposalOnboardingAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => CustomerOnboarding)
  @Column({ primaryKey: true })
  onboarding_id!: number

  @ForeignKey(() => Proposal)
  @Column({ primaryKey: true })
  proposal_id!: number

  @Column
  path: string

  @BelongsTo(() => CustomerOnboarding, { foreignKey: 'onboarding_id' })
  onboarding!: CustomerOnboarding

   @BelongsTo(() => Proposal, { foreignKey: 'proposal_id' })
  proposal!: Proposal
}
