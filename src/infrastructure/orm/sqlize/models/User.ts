import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { CommonModel } from '@/infrastructure/orm/sqlize/commonModel'
import { Column, Table } from 'sequelize-typescript'

@Table({
  tableName: 'users',
  schema: CRM_SCHEMA,
})
export class User extends CommonModel {
  @Column
  public email: string

  @Column
  public code: string

  @Column
  public password: string

  @Column
  public name: string

  @Column
  public is_active: boolean

  @Column
  public unblock_at: Date

  @Column
  public block_count: number
}
