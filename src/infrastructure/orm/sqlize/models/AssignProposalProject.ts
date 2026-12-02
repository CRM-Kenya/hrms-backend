import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Proposal } from './Proposal'
import { Project } from './Project'

@Table({
  tableName: 'assign_proposal_project',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignProposalProject extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => Proposal)
  @Column({ primaryKey: true })
  proposal_id!: number

  @ForeignKey(() => Project)
  @Column({ primaryKey: true })
  project_id!: number
  
  @BelongsTo(() => Proposal, { foreignKey: 'proposal_id' })
  proposals!: Proposal

  @BelongsTo(() => Project, { foreignKey: 'project_id' })
  projects!: Project
}