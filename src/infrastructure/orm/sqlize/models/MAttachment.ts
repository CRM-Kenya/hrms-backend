import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'm_attachment',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class MAttachment extends CommonModel {
  @Column
  public name: string

  @Column
  public path: string
  
  @Column
  public is_active: boolean
  
  @BelongsTo(() => Employee, {
    foreignKey: 'created_by',
    as: 'createdByEmployee',
  })
  public createdByEmployee: Employee

  @BelongsTo(() => Employee, {
    foreignKey: 'updated_by',
    as: 'updatedByEmployee',
  })
  public updatedByEmployee: Employee
}
