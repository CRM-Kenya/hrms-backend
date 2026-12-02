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
import { Project } from './Project'
import { Customer } from './Customer'
import { MTimesheetStatus } from './MTimesheetStatus'
import { Employee } from './Employee'
import { TSProjectDate } from './TSProjectDate'

@Table({
  tableName: 'timesheet_project',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class TimesheetProject extends CommonModel {
  @ForeignKey(() => Project)
  @Column
  project_id!: number

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @ForeignKey(() => Customer)
  @Column
  client_id!: number

  @ForeignKey(() => MTimesheetStatus)
  @Column
  status_id!: number

  @Column(DataType.TIME)
  total_hrs!: string

  @BelongsTo(() => Project)
  project!: Project

  @BelongsTo(() => Customer)
  client!: Customer

  @BelongsTo(() => MTimesheetStatus)
  status!: MTimesheetStatus

  @BelongsTo(() => Employee, { foreignKey: 'created_by' })
  createdByEmployee!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  employees!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'updated_by' })
  updatedByEmployee!: Employee

  @HasMany(() => TSProjectDate)
  projectDate!: TSProjectDate
}
