import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  ForeignKey,
  Table
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'
import { ProjectSubtask } from './ProjectSubtask'

@Table({
  tableName: 'project_subtask_assignees',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ProjectSubtaskAssignee extends CommonModelMasters {
  @ForeignKey(() => ProjectSubtask)
  @Column
  project_subtask_id: number

  @ForeignKey(() => Employee)
  @Column
  assignee_id: number

  @BelongsTo(() => ProjectSubtask)
  project_task!: ProjectSubtask
  
  @BelongsTo(() => Employee)
  assignee!: Employee

}
