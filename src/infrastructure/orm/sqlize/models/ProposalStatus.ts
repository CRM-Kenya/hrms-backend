import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Proposal } from './Proposal';

@Table({ tableName: 'm_proposal_status',
  schema: CRM_SCHEMA, timestamps: false })
export class ProposalStatus extends CommonModelMasters {
  @Column
  name: string

  @Column
  public is_active: number

  @HasMany(() => Proposal)
  proposals: Proposal[];
  
}
