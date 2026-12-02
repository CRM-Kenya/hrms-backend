import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { LeavePlan } from './LeavePlan'
import { LeaveRequest } from './LeaveRequest'

@Table({
  tableName: 'm_leave_status',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MLeaveStatus extends CommonModelMasters {
  @Column
  public name: string

  @Column
  public is_active: number

  @HasMany(() => LeavePlan)
  status: LeavePlan[]

  @HasMany(() => LeaveRequest)
  req_status: LeaveRequest[]
}
