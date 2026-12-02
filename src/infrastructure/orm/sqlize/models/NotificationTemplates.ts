import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table, BelongsTo, ForeignKey, DataType } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Module } from './Module'

@Table({
  tableName: 'notification_templates',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class NotificationTemplates extends CommonModelMasters {
  @Column
  public template: string

  @Column
  public header_message: string
  
  @ForeignKey(() => Module)
  @Column
  module_id?: number

  @Column
  public is_active: number

  @Column(DataType.ENUM('create', 'edit', 'review', 'delete'))
  activity: string

  @BelongsTo(() => Module)
  public module: Module

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** HRMS event identifier matched by hr_notification_settings.event_key */
  @Column({ type: DataType.STRING(100), allowNull: true })
  event_key: string | null
}
