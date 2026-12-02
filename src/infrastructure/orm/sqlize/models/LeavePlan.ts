import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from 'sequelize-typescript'
import { Employee } from './Employee'
import { MLeaveStatus } from './MLeaveStatus'
import { CommonModelMasters } from '../commonModel'
import { MLeaveRequestType } from './MLeaveRequestType'
import { LeavePlanApprover } from './LeavePlanApprover'
import { HrPolicy } from './HrPolicy'

@Table({
  tableName: 'leave_plans',
  timestamps: true,
})
export class LeavePlan extends CommonModelMasters {
  @Column({ primaryKey: true, autoIncrement: true })
  id!: number

  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @ForeignKey(() => MLeaveRequestType)
  @Column
  req_id!: number

  @ForeignKey(() => Employee)
  @Column
  approved_by_hr?: number

  @ForeignKey(() => Employee)
  @Column
  approved_by_manager?: number

  @ForeignKey(() => Employee)
  @Column
  approved_by_supervisor?: number

  @ForeignKey(() => Employee)
  @Column
  rejected_by?: number

  @ForeignKey(() => MLeaveStatus)
  @Column
  status_id!: number

  @ForeignKey(() => MLeaveStatus)
  @Column
  status_by_supervisor!: number

  @ForeignKey(() => MLeaveStatus)
  @Column
  status_by_manager!: number

  @ForeignKey(() => MLeaveStatus)
  @Column
  status_by_hr!: number

  @Column
  from_date!: string

  @Column
  to_date!: string

  @Column
  leave_days!: number

  @Column
  working_days!: number

  @Column
  remarks?: string

  @Column
  code: string

  @Column(DataType.NOW)
  @CreatedAt
  public created_at: string

  @Column(DataType.NOW)
  @UpdatedAt
  public updated_at: number

  @BelongsTo(() => MLeaveRequestType, {
    foreignKey: 'req_id',
    as: 'requestType',
  })
  requestType!: MLeaveRequestType

  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'requestedBy' })
  requestedBy!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'approved_by_hr', as: 'approvedByHr' })
  approvedByHr?: Employee

  @BelongsTo(() => Employee, { foreignKey: 'approved_by_supervisor', as: 'approvedBySupervisor' })
  approvedBySupervisor?: Employee

  @BelongsTo(() => Employee, { foreignKey: 'approved_by_manager', as: 'approvedByManager' })
  approvedByManager?: Employee

  @BelongsTo(() => Employee, { foreignKey: 'rejected_by', as: 'rejectedBy' })
  rejectedBy?: Employee

  @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_id', as: 'leaveStatus' })
  leaveStatus!: MLeaveStatus

  @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_by_supervisor', as: 'statusBySupervisor' })
  statusBySupervisor!: MLeaveStatus

  @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_by_manager', as: 'statusByManager' })
  statusByManager!: MLeaveStatus

   @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_by_hr', as: 'statusByHr' })
    statusByHr!: MLeaveStatus

   @HasMany(() => LeavePlanApprover)
    public leavePlanApprover: LeavePlanApprover[]

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Leave policy the plan is for */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Calendar year of the plan */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  plan_year: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
