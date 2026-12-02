import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  HasMany,
} from 'sequelize-typescript'
import { TimesheetProject } from './TimesheetProject'
import { CommonModelMasters } from '../commonModel'
import { ProjectTask } from './ProjectTask'
import { TSProjectDateDisbursement } from './TSProjectDateDisbursement'

@Table({
  tableName: 'ts_project_date',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class TSProjectDate extends CommonModelMasters {
  @ForeignKey(() => TimesheetProject)
  @Column
  timesheet_id!: number

  @Column(DataType.NOW)
  project_date!: Date

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  task_name!: string

  @Column(DataType.TIME)
  hours!: string

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  description?: string

  @Column
  remarks!: string
  
  @BelongsTo(() => TimesheetProject)
  timesheet!: TimesheetProject

  @HasMany(() => TSProjectDateDisbursement)
  disbursements!: TSProjectDateDisbursement[]
}
