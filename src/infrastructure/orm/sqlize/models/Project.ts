import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  HasMany,
  BelongsToMany,
} from 'sequelize-typescript'
import { Employee } from './Employee'
import { MServiceLine } from './MServiceLine'
import { MProjectStatus } from './MProjectStatus'
import { CommonModel } from '../commonModel'
import { Proposal } from './Proposal'
import { Project_FollowUps } from './Project_FollowUps'
import { MServiceType } from './MServiceType'
import { Customer } from './Customer'
import { ProjectTask } from './ProjectTask'
import { ProjectTeamMembers } from './ProjectTeamMembers'
import { TimesheetProject } from './TimesheetProject'
import { Invoice } from './Invoice'
import { MSubServiceType } from './MSubServiceType'
import { ResourceProject } from './ResourceProject'
import { ResourceAllocation } from './ResourceAllocation'
import { StatusTransitionLog } from './StatusTransitionLog'
import { ProjectComment } from './ProjectComment'

@Table({
  tableName: 'projects',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class Project extends CommonModel {
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  name!: string

  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  code!: string

  @ForeignKey(() => Employee)
  @Column({
    allowNull: false,
  })
  manager!: number

  @ForeignKey(() => Employee)
  @Column({
    allowNull: false,
  })
  partner!: number

  @ForeignKey(() => Customer)
  @Column({
    allowNull: false,
  })
  client!: number

  @ForeignKey(() => Employee)
  @Column({
    allowNull: true,
  })
  client_relation!: number

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  start_date!: string

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  end_date!: string

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  report_sign_date!: string

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  audit_year!: number

  @Column({
    type: DataType.DECIMAL(10, 2),
    allowNull: true,
  })
  approved_fees!: number

  @Column({
    type: DataType.DECIMAL(10, 2),
    allowNull: true,
  })
  total_costs!: number

  @Column({
    type: DataType.DECIMAL(10, 2),
    allowNull: true,
  })
  agreed_fees!: number

  @Column({
    type: DataType.DECIMAL(10, 2),
    allowNull: true,
  })
  recoverability!: number

  @ForeignKey(() => MServiceLine)
  @Column({
    allowNull: false,
  })
  service_line_id!: number

  @ForeignKey(() => MServiceType)
  @Column({
    allowNull: false,
  })
  service_type_id!: number

  @ForeignKey(() => MSubServiceType)
  @Column({
    allowNull: false,
  })
  sub_service_type_id!: number

  @ForeignKey(() => Proposal)
  @Column({
    allowNull: false,
  })
  proposal_id!: number

  @ForeignKey(() => MProjectStatus)
  @Column({
    allowNull: false,
  })
  status_id!: number

  @Column({
    allowNull: false,
    defaultValue: true,
  })
  is_active!: number

  @Column({
    allowNull: true,
  })
  approval_req_send!: number

  @Column({
    allowNull: false,
    defaultValue: false,
  })
  invoice_requested!: number

  @Column({
    allowNull: false,
    defaultValue: false,
  })
  crated_client_portal!: number

  @Column({
    allowNull: false,
    defaultValue: false,
  })
  payment_received!: number

  @Column({
    allowNull: false,
    defaultValue: false,
  })
  leap_planed!: number

  @Column({
    allowNull: false,
    defaultValue: false,
  })
  client_planning_meeting!: number

  @Column({
    allowNull: false,
    defaultValue: false,
  })
  team_planning_meeting!: number

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  planned_start_date!: string

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  actual_start_date!: string

  @ForeignKey(() => Employee)
  @Column({
    allowNull: true,
  })
  main_incharge!: number

  @ForeignKey(() => Employee)
  @Column({
    allowNull: true,
  })
  end_date_approved_by!: number

  @ForeignKey(() => Employee)
  @Column({
    allowNull: true,
  })
  remarks_by!: number

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  approved_at!: string

  @Column({
    type: DataType.ENUM('Approved', 'Rejected'),
    allowNull: true,
  })
  end_date_approved!: 'Approved' | 'Rejected'

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  remarks!: string

  @Column({
    type: DataType.DECIMAL(18, 2),
    allowNull: true,
  })
  over_run_amount!: string | null

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  over_run_remarks!: string | null

  @Column({
    allowNull: false,
    defaultValue: 0,
  })
  is_comments_stop!: number

  @BelongsTo(() => Employee, { foreignKey: 'manager' })
  managerEmployee!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'main_incharge' })
  mainIncharge!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'partner' })
  partnerInventory!: Employee

  @BelongsTo(() => Customer, { foreignKey: 'client' })
  clientDetail!: Customer

  @BelongsTo(() => Employee, { foreignKey: 'client_relation' })
  clientRelation!: Employee

  @BelongsTo(() => MServiceLine, { foreignKey: 'service_line_id' })
  serviceLine!: MServiceLine

  @BelongsTo(() => MServiceType, { foreignKey: 'service_type_id' })
  serviceType!: MServiceType

  @BelongsTo(() => MSubServiceType, { foreignKey: 'sub_service_type_id' })
  subServiceType!: MServiceType

  @BelongsTo(() => Proposal, { foreignKey: 'proposal_id' })
  proposal!: Proposal

  @BelongsTo(() => MProjectStatus, { foreignKey: 'status_id' })
  projectStatus!: MProjectStatus

  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  public createdByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'updated_by',
    as: 'updatedByEmployee',
  })
  @BelongsTo(() => Employee, {
    foreignKey: 'end_date_approved_by',
    as: 'approvedBy',
  })
  @BelongsTo(() => Employee, {
    foreignKey: 'remarks_by',
    as: 'remarksBy',
  })
  @HasMany(() => Project_FollowUps)
  followUps!: Project_FollowUps

  @HasMany(() => ProjectTeamMembers)
  team!: ProjectTeamMembers[]

  @HasMany(() => ProjectTask)
  tasks!: ProjectTask[]

  @HasMany(() => ProjectComment)
  projectComment!: ProjectComment[]

  @HasMany(() => TimesheetProject)
  timesheet!: TimesheetProject[]

  @HasMany(() => Invoice)
  invoice!: Invoice[]

  @HasMany(() => ResourceProject)
  resources!: ResourceProject[]

  @BelongsToMany(() => ResourceAllocation, () => ResourceProject)
  allocations!: ResourceAllocation[]

  @HasMany(() => StatusTransitionLog, {
    foreignKey: 'entity_id',
    constraints: false,
    scope: {
      module_name: 'project',
    },
  })
  statusTransitionLogs!: StatusTransitionLog[]
}
