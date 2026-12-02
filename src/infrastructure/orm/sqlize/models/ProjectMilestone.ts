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
import { MServiceLine } from './MServiceLine'
import { MServiceType } from './MServiceType'

@Table({
  tableName: 'project_milestone',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class ProjectMilestone extends CommonModel {
  @ForeignKey(() => MServiceLine)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
  })
  service_line_id!: number

  @ForeignKey(() => MServiceType)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
  })
  service_type_id!: number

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

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  serviceLine!: MServiceLine

  @BelongsTo(() => MServiceType, { foreignKey: 'service_type_id' })
  serviceType!: MServiceType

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
