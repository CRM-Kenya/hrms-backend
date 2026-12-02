import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, BelongsTo } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'status_transition_log',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class StatusTransitionLog extends CommonModelMasters {
  @Column
  public module_name: string

  @Column
  public entity_id: number

  @Column
  public from_status: string

  @Column
  public to_status: string

  @Column
  public transition_time: string

  @Column
  public time_taken_seconds: number

  @Column
  public created_by: number

  @BelongsTo(() => Employee, 'created_by')
  createdBy: Employee
}
