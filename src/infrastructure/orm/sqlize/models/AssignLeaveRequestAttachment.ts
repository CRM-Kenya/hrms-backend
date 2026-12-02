import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { LeaveRequest } from './LeaveRequest'

@Table({
  tableName: 'assign_leave_request_attachment',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class AssignLeaveRequestAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => LeaveRequest)
  @Column({ primaryKey: true })
  leave_request_id!: number

  @Column
  path: string

  @BelongsTo(() => LeaveRequest, { foreignKey: 'leave_request_id' })
  leaveRequests!: LeaveRequest
}