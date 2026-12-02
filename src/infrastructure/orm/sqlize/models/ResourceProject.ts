import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  Model,
  BelongsTo,
  DataType,
} from 'sequelize-typescript'
import { Project } from './Project'
import { ResourceAllocation } from './ResourceAllocation'

@Table({
  tableName: 'resource_project',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class ResourceProject extends Model {
  @ForeignKey(() => Project)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  project_id!: number

  @ForeignKey(() => ResourceAllocation)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    allowNull: false,
    primaryKey: true,
  })
  resource_id!: number

  @BelongsTo(() => Project, { foreignKey: 'project_id' })
  project!: Project

  @BelongsTo(() => ResourceAllocation, { foreignKey: 'resource_id' })
  resourceAllocation!: ResourceAllocation
}
