import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { Project } from './Project'

@Table({
  tableName: 'project_comments',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class ProjectComment extends CommonModel {
  @ForeignKey(() => Project)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
  })
  project_id!: number

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  comment?: string

  @BelongsTo(() => Project, { foreignKey: 'project_id' })
  project!: Project

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  public createdByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'updated_by',
    as: 'updatedByEmployee',
  })
  public updatedByEmployee: Employee
}
