import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Project } from './Project'
import { Employee } from './Employee'

@Table({
  tableName: 'project_team_members',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ProjectTeamMembers extends CommonModelMasters {
  @ForeignKey(() => Project)
  @Column
  project_id!: number

  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'teamMembers' })
  teamMembers!: Employee

  @BelongsTo(() => Project, {
    foreignKey: 'project_id',
    as: 'employeeProjects',
  })
  employeeProjects!: Project[]
}
