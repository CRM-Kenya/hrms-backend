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
import { MOffDuty } from './MOffDuty'
import { MTimesheetStatus } from './MTimesheetStatus'
import { Employee } from './Employee'
import { TSOffDutyDate } from './TSOffDutyDate'

@Table({
  tableName: 'timesheet_off_duty',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class TimesheetOffDuty extends CommonModel {
  @ForeignKey(() => MOffDuty)
  @Column
  off_duty_id!: number

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @ForeignKey(() => MTimesheetStatus)
  @Column
  status_id!: number

  @Column(DataType.TIME)
  total_hrs!: string

  @BelongsTo(() => MOffDuty)
  offDuty!: MOffDuty

  @BelongsTo(() => MTimesheetStatus)
  status!: MTimesheetStatus

  @BelongsTo(() => Employee, { foreignKey: 'created_by' })
  createdByEmployee!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  employees!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'updated_by' })
  updatedByEmployee!: Employee

  @HasMany(() => TSOffDutyDate)
  offDutyDate!: TSOffDutyDate
}
