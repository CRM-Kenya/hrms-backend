import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  HasMany,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { Project } from './Project'
import { MTask } from './MTask'
import { PaymentTerm } from './PaymentTerm'
import { ProjectTaskAssignee } from './ProjectTaskAssignee'
import { ProjectSubtask } from './ProjectSubtask'

@Table({
  tableName: 'project_tasks',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class ProjectTask extends CommonModel {
  @ForeignKey(() => Project)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
  })
  project_id!: number

  @ForeignKey(() => PaymentTerm)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: true,
  })
  milestone_id!: number

  @ForeignKey(() => MTask)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
  })
  task_id!: number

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

  @BelongsTo(() => Project, { foreignKey: 'project_id' })
  project!: Project

  @BelongsTo(() => PaymentTerm, { foreignKey: 'milestone_id' })
  milestone!: PaymentTerm

  @BelongsTo(() => MTask, { foreignKey: 'task_id' })
  task!: MTask

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  createdByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'updated_by',
    as: 'updatedByEmployee',
  })
  updatedByEmployee: Employee

  @HasMany(() => ProjectTaskAssignee, { foreignKey: 'project_task_id' })
  assignees: ProjectTaskAssignee[]

  @HasMany(() => ProjectSubtask, { foreignKey: 'project_task_id', as: 'subtasks' })
  subtasks: ProjectSubtask[]
}
