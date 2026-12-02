import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  HasMany,
} from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Employee } from './Employee'
import { Project_FollowUps } from './Project_FollowUps'

@Table({
  tableName: 'project_followup_emp',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class FollowUpEmployees extends CommonModelMasters {
  @ForeignKey(() => Project_FollowUps)
  @Column
  followup_id!: number

  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @BelongsTo(() => Project_FollowUps, {
    foreignKey: 'followup_id',
  })
  followUps!: Project_FollowUps

  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'empName' })
  empName!: Employee
}
