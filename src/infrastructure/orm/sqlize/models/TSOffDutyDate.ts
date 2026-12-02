import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  HasMany,
} from 'sequelize-typescript'
import { TimesheetOffDuty } from './TimesheetOffDuty'
import { CommonModelMasters } from '../commonModel'
import { TSOffDutyDisbursement } from './TSOffDutyDisbursement'

@Table({
  tableName: 'ts_off_duty_date',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class TSOffDutyDate extends CommonModelMasters {
  @ForeignKey(() => TimesheetOffDuty)
  @Column
  timesheet_id!: number

  @Column(DataType.NOW)
  off_duty_date!: Date

  @Column(DataType.TIME)
  hours!: string

  @Column
  remarks!: string
  
  @BelongsTo(() => TimesheetOffDuty)
  timesheet!: TimesheetOffDuty

  @HasMany(() => TSOffDutyDisbursement)
  disbursements!: TSOffDutyDisbursement[]
}
