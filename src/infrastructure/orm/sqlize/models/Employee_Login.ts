import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'

@Table({
  tableName: 'employee_login',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Employee_Login extends CommonModelMasters {
  @Column
  employee_id!: number

  @Column
  public email: string

  @Column
  public code: string

  @Column
  public password: string

  @Column
  public is_active: boolean

  @Column
  public unblock_at: Date

  @Column
  public block_count: number
}
