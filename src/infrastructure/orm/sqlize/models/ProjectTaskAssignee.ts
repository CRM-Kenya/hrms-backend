import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  ForeignKey,
  Table
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'
import { ProjectTask } from './ProjectTask'

@Table({
  tableName: 'project_task_assignees',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ProjectTaskAssignee extends CommonModelMasters {
  @ForeignKey(() => ProjectTask)
  @Column
  project_task_id: number

  @ForeignKey(() => Employee)
  @Column
  assignee_id: number

  @BelongsTo(() => ProjectTask)
  project_task!: ProjectTask
  
  @BelongsTo(() => Employee)
  assignee!: Employee

}
