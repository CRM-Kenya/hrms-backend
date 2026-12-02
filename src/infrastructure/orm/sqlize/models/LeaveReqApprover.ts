import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'
import { LeaveRequest } from './LeaveRequest'

@Table({
  tableName: 'leave_request_approvers',
  timestamps: false,
})
export class LeaveReqApprover extends CommonModelMasters {
  @ForeignKey(() => Employee)
  @Column
  public approver_id: number

  @ForeignKey(() => LeaveRequest)
  @Column
  public leave_req_id: number

  @Column
  public is_active: number
  
  @BelongsTo(() => LeaveRequest, { foreignKey: 'leave_req_id' })
  public query: LeaveRequest

  @BelongsTo(() => Employee, { foreignKey: 'approver_id'})
  public approver: Employee
}
