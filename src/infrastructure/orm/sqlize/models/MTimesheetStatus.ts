import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, DataType } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'm_timesheet_status',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MTimesheetStatus extends CommonModelMasters {
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  name!: string

  @Column({
    type: DataType.TINYINT,
    defaultValue: 1,
  })
  is_active!: boolean
}
