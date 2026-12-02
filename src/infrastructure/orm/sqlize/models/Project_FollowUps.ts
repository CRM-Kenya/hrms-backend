import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  HasMany,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Project } from './Project'
import { FollowUpEmployees } from './FollowUpEmployees'

@Table({
  tableName: 'project_follow_up',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Project_FollowUps extends CommonModelMasters {
  @ForeignKey(() => Project)
  @Column
  project_id: number

  @Column
  followup_date: string

  @Column
  action: string

  @Column
  remarks: string

  @BelongsTo(() => Project)
  project!: Project

  @HasMany(() => FollowUpEmployees)
  employessFollowUp!: FollowUpEmployees
}
