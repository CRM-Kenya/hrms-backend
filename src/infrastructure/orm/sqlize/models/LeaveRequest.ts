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
import { Employee } from './Employee'
import { MLeaveRequestType } from './MLeaveRequestType'
import { MLeaveStatus } from './MLeaveStatus'
import { AirTicketDetails } from './AirTicketDetails'
import { LeaveReqApprover } from './LeaveReqApprover'
import { HrPolicy } from './HrPolicy'
import { HrBulkUploadLog } from './HrBulkUploadLog'

@Table({
  tableName: 'leave_request',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class LeaveRequest extends CommonModel {
  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @ForeignKey(() => MLeaveRequestType)
  @Column
  req_type_id!: number

  @ForeignKey(() => Employee)
  @Column
  approved_by?: number

  @ForeignKey(() => MLeaveStatus)
  @Column
  status_id!: number

  @Column(DataType.DATE)
  from_date!: string

  @Column(DataType.DATE)
  to_date!: string

  @Column(DataType.DATE)
  leaving_date!: string

  @Column(DataType.DATE)
  joining_date!: string

  @Column(DataType.FLOAT)
  total_days?: number

  @Column(DataType.TEXT)
  reason!: string

  @Column(DataType.STRING(50))
  relationship?: string

  @Column
  code: string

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
  status_by_supervisor!: number

  @ForeignKey(() => MLeaveStatus)
  @Column
  status_by_manager!: number

   @ForeignKey(() => MLeaveStatus)
  @Column
  status_by_hr!: number

  @Column({
    type: DataType.ENUM('Settlement', 'No Settlement'),
    defaultValue: null,
  })
  settlement?: 'Settlement' | 'No Settlement'

  @Column(DataType.BOOLEAN)
  start_half_day!: boolean

  @Column(DataType.BOOLEAN)
  end_half_day!: boolean

  @Column(DataType.BOOLEAN)
  air_ticket!: boolean

  @Column(DataType.BOOLEAN)
  include_holiday_weekend!: boolean

  @Column(DataType.TEXT)
  remarks?: string

  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'employee' })
  employee!: Employee

  @BelongsTo(() => MLeaveRequestType, {
    foreignKey: 'req_type_id',
    as: 'requestType',
  })
  requestType!: MLeaveRequestType

  @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_id', as: 'status' })
  status!: MLeaveStatus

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
  
    @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_by_supervisor', as: 'statusBySupervisor' })
    statusBySupervisor!: MLeaveStatus
  
    @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_by_manager', as: 'statusByManager' })
    statusByManager!: MLeaveStatus
  
    @BelongsTo(() => MLeaveStatus, { foreignKey: 'status_by_hr', as: 'statusByHr' })
    statusByHr!: MLeaveStatus

     @HasMany(() => LeaveReqApprover)
      public leaveReqApprover: LeaveReqApprover[]

  @HasMany(() => AirTicketDetails)
  airTicketDetails: AirTicketDetails[]

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Leave policy applied for (req_type_id stays populated from the policy leave type) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Duration with decimals, e.g. 1.00 (existing total_days is INT) */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: true })
  duration: number | null

  /** Days or hours (policy may allow hours) */
  @Column({ type: DataType.ENUM('days', 'hours'), allowNull: false, defaultValue: 'days' })
  duration_unit: 'days' | 'hours'

  /** Relief Officer */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  relief_officer_id: number | null

  /** Relief officer approval before the workflow starts */
  @Column({ type: DataType.ENUM('not_required', 'pending', 'accepted', 'declined'), allowNull: false, defaultValue: 'not_required' })
  relief_officer_status: 'not_required' | 'pending' | 'accepted' | 'declined'

  /** Handover note when required by the paygrade setting */
  @Column({ type: DataType.TEXT, allowNull: true })
  handover_note: string | null

  /** Request was backdated */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_backdated: number

  /** How the row was created (Upload Leave History = bulk_upload) */
  @Column({ type: DataType.ENUM('application', 'admin', 'bulk_upload'), allowNull: false, defaultValue: 'application' })
  source: 'application' | 'admin' | 'bulk_upload'

  /** Upload batch for imported history */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  bulk_upload_id: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Employee, 'relief_officer_id')
  relief_officer: Employee

  @BelongsTo(() => HrBulkUploadLog, 'bulk_upload_id')
  bulk_upload: HrBulkUploadLog

  /** [PENDING CONFIRMATION] Employee resumption confirmation after an approved leave */
  @Column({ type: DataType.ENUM('not_due', 'pending', 'confirmed', 'declined'), allowNull: false, defaultValue: 'not_due' })
  resumption_status: 'not_due' | 'pending' | 'confirmed' | 'declined'

  /** Date the employee actually resumed */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  actual_resumption_date: string | null

  /** Admin / line manager who confirmed or declined the resumption */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  resumption_confirmed_by: number | null

  /** Resumption decision time */
  @Column({ type: DataType.DATE, allowNull: true })
  resumption_confirmed_at: Date | null

  /** Time the employee cancelled the pending request */
  @Column({ type: DataType.DATE, allowNull: true })
  cancelled_at: Date | null

  @BelongsTo(() => Employee, 'resumption_confirmed_by')
  resumption_confirmed_by_ref: Employee
}
