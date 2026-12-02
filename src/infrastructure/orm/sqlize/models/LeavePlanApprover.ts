import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'
import { LeavePlan } from './LeavePlan'

@Table({
  tableName: 'leave_plan_approvers',
  timestamps: false,
})
export class LeavePlanApprover extends CommonModelMasters {
  @ForeignKey(() => Employee)
  @Column
  public emp_id: number

  @ForeignKey(() => LeavePlan)
  @Column
  public query_id: number

  @Column
  public is_active: number
  
  @BelongsTo(() => LeavePlan, { foreignKey: 'query_id' })
  public query: LeavePlan

  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'employee' })
  public employee: Employee
}
