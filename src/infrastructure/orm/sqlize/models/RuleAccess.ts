import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Department } from './Department'
import { Rule } from './Rule'
import { MJobRoles } from './MJobRoles'
import { Employee } from './Employee'

@Table({
  tableName: 'rule_access_through',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class RuleAccess extends CommonModelMasters {
  @ForeignKey(() => Rule)
  @Column
  rule_id: number
  @ForeignKey(() => Department)
  @Column
  department_id: number
  @ForeignKey(() => MJobRoles)
  @Column
  job_role_id: number
  @ForeignKey(() => Employee)
  @Column
  employee_id: number
  

  @BelongsTo(() => Department, {
    foreignKey: 'department_id',
    as: 'departments',
  })
  public departments: Department

  @BelongsTo(() => Rule)
  public rule: Rule[]

  @BelongsTo(() => MJobRoles)
  public jobRole: MJobRoles

  @BelongsTo(() => Employee)
  public employee: Employee
}
