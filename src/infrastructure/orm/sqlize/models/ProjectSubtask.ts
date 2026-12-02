import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  Table
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { MSubtask } from './MSubtask'
import { PaymentTerm } from './PaymentTerm'
import { ProjectTask } from './ProjectTask'
import { ProjectSubtaskAssignee } from './ProjectSubtaskAssignee'

@Table({
  tableName: 'project_subtasks',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ProjectSubtask extends CommonModel {
  @ForeignKey(() => ProjectTask)
  @Column
  project_task_id: number

  @ForeignKey(() => PaymentTerm)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: true,
  })
  milestone_id!: number

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  name!: string

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  description?: string

  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  due_date!: Date

  @Column({
    type: DataType.ENUM('High', 'Medium', 'Low'),
    allowNull: false,
    defaultValue: 'Medium',
  })
  priority!: 'High' | 'Medium' | 'Low'

  @Column({
    type: DataType.ENUM('Not yet started', 'In progress', 'Finished'),
    allowNull: false,
    defaultValue: 'Not yet started',
  })
  status!: 'Not yet started' | 'In progress' | 'Finished'

  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  tags?: object

  @BelongsTo(() => PaymentTerm, { foreignKey: 'milestone_id' })
  milestone!: PaymentTerm

  @ForeignKey(() => MSubtask)
  @Column
  subtask_id: number

  @BelongsTo(() => ProjectTask, { foreignKey: 'project_task_id', as: 'projectTask' })
  project_task!: ProjectTask
  
  @BelongsTo(() => MSubtask)
  subtask!: MSubtask

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  createdByEmployee: Employee

  @HasMany(() => ProjectSubtaskAssignee, { foreignKey: 'project_subtask_id' })
  assignees: ProjectSubtaskAssignee[]
}
