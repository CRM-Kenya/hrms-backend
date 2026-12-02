import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Column,
  Table,
  BelongsTo,
  ForeignKey,
  DataType,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { NotificationTemplates } from './NotificationTemplates'
import { Employee } from './Employee'
import { NotificationEmpStatus } from './NotificationEmpStatus'

@Table({
  tableName: 'notifications',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class Notifications extends CommonModelMasters {
  @Column
  public message: string

  @Column
  public header_message: string

  @Column
  public module_url: string

  @ForeignKey(() => NotificationTemplates)
  @Column
  template_id?: number

  @Column
  entity_id: number

  @Column
  code: string

  @Column
  customer_name: string

  @Column
  public is_active: number

  @Column(DataType.ENUM('Review', 'Delete', 'Suspend', 'Close', 'Pending'))
  status: string

  @Column(DataType.NOW)
  @CreatedAt
  public created_at: Date

  @Column(DataType.NOW)
  @UpdatedAt
  public updated_at: Date

  @ForeignKey(() => Employee)
  @Column
  public lead_owner: number

  @ForeignKey(() => Employee)
  @Column
  public project_incharge: number

  @ForeignKey(() => Employee)
  @Column
  public reporting_manager: number

  @ForeignKey(() => Employee)
  @Column
  public employee_timesheet_approver: number

  @ForeignKey(() => Employee)
  @Column
  public project_partner: number

  @ForeignKey(() => Employee)
  @Column(DataType.JSON)
  public team_member: number[]

  @ForeignKey(() => Employee)
  @Column(DataType.JSON)
  public hr_employee: number[]

  @ForeignKey(() => Employee)
  @Column(DataType.JSON)
  public manage_partner: number[]

  @ForeignKey(() => Employee)
  @Column
  created_by?: number

  @ForeignKey(() => Employee)
  @Column
  reviewed_by?: number

  @BelongsTo(() => NotificationTemplates, 'template_id')
  public template: NotificationTemplates

  @BelongsTo(() => Employee, 'created_by')
  public createdBy: Employee

  @BelongsTo(() => Employee, 'reviewed_by')
  public updatedBy: Employee

  @BelongsTo(() => Employee, 'lead_owner')
  public owner: Employee

  @BelongsTo(() => Employee, 'project_incharge')
  public incharge: Employee

  @BelongsTo(() => Employee, 'project_partner')
  public partner: Employee

  @BelongsTo(() => Employee, 'reporting_manager')
  public report_manager: Employee

  @BelongsTo(() => Employee, 'employee_timesheet_approver')
  public emp_timesheet_approver: Employee

  @HasMany(() => NotificationEmpStatus, {
    foreignKey: 'notification_id',
    as: 'notificationsEmpStatus',
  })
  public notificationsEmpStatus!: NotificationEmpStatus[]
}
