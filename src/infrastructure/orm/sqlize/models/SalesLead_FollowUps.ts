import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, ForeignKey, BelongsTo } from 'sequelize-typescript'
import { SalesLead } from './SalesLead'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'saleslead_follow_up',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class SalesLead_FollowUps extends CommonModelMasters {
  @ForeignKey(() => SalesLead)
  @Column
  saleslead_id: number

  @Column
  followup_date: string
  @ForeignKey(() => Employee)
  @Column
  followup_emp_id: number

  @Column
  action: string

  @Column
  remarks: string
  @BelongsTo(() => Employee)
  public empDetail: Employee

  @BelongsTo(() => SalesLead)
  public salesLead: SalesLead
}
