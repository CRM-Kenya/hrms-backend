import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  HasMany,
} from 'sequelize-typescript'
import { TimesheetNonChargeable } from './TimesheetNonChargeable'
import { CommonModelMasters } from '../commonModel'
import { TSNonChargeableDisbursement } from './TSNonChargeableDisbursement'

@Table({
  tableName: 'ts_non_chargeable_date',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class TSNonChargeableDate extends CommonModelMasters {
  @ForeignKey(() => TimesheetNonChargeable)
  @Column
  timesheet_id!: number

  @Column(DataType.NOW)
  non_chargeable_date!: Date

  @Column(DataType.TIME)
  hours!: string

  @Column
  remarks!: string

  @BelongsTo(() => TimesheetNonChargeable)
  timesheet!: TimesheetNonChargeable

  @HasMany(() => TSNonChargeableDisbursement)
  disbursements!: TSNonChargeableDisbursement[]
}
