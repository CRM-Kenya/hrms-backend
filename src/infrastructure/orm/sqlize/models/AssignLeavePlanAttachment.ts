import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { LeavePlan } from './LeavePlan'

@Table({
  tableName: 'assign_leave_plan_attachment',
  timestamps: false,
})
export class AssignLeavePlanAttachment extends CommonModelMasters {
  @Column
  id!: number

  @ForeignKey(() => LeavePlan)
  @Column({ primaryKey: true })
  leave_plan_id!: number

  @Column
  path: string

  @BelongsTo(() => LeavePlan, { foreignKey: 'leave_plan_id' })
  leavePlans!: LeavePlan
}