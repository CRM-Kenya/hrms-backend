import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  BelongsToMany,
  HasMany,
} from 'sequelize-typescript'
import { Employee } from './Employee'
import { CommonModel } from '../commonModel'
import { Project } from './Project'
import { ResourceProject } from './ResourceProject'

@Table({
  tableName: 'resource_allocation',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class ResourceAllocation extends CommonModel {
  @Column({ primaryKey: true, autoIncrement: true })
  id!: number

  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @Column
  from_date!: string

  @Column
  to_date!: string

  @Column
  allocation_date!: string

  @Column
  working_hours!: number

  @Column
  remarks?: string

   @Column
  public is_active: number
  
  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'employee' })
  employee!: Employee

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

  @BelongsToMany(() => Project, () => ResourceProject)
  project!: Project[]
}
