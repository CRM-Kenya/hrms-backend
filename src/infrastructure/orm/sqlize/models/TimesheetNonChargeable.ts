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
import { MTimesheetStatus } from './MTimesheetStatus'
import { Employee } from './Employee'
import { MNonChargeable } from './MNonChargeable'
import { TSNonChargeableDate } from './TSNonChargeableDate'

@Table({
  tableName: 'timesheet_non_chargeable',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class TimesheetNonChargeable extends CommonModel {
  @ForeignKey(() => MNonChargeable)
  @Column
  non_chargeable_id!: number

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number
  
  @ForeignKey(() => MTimesheetStatus)
  @Column
  status_id!: number

  @Column(DataType.TIME)
  total_hrs!: string

  @BelongsTo(() => MNonChargeable)
  nonChargeable!: MNonChargeable

  @BelongsTo(() => MTimesheetStatus)
  status!: MTimesheetStatus

  @BelongsTo(() => Employee, { foreignKey: 'created_by' })
  createdByEmployee!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'employee_id' })
  employees!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'updated_by' })
  updatedByEmployee!: Employee

  @HasMany(() => TSNonChargeableDate)
  nonChargeableDate!: TSNonChargeableDate
}
