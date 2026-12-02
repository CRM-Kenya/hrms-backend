import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  BelongsTo,
  Column,
  ForeignKey,
  HasMany,
  Table,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Module } from './Module'
import { Department } from './Department'
import { Access_Type } from '@/infrastructure/configs/constants/enums'
import { RuleAccess } from './RuleAccess'

@Table({
  tableName: 'rule',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Rule extends CommonModel {
  @ForeignKey(() => Module)
  @Column
  module_id!: number
  @Column
  access_type: Access_Type

  @Column
  lead_owner!: boolean

  @Column
  client_relation!: boolean

  @Column
  project_incharge!: boolean

  @Column
  reporting_manager!: boolean

  @Column
  project_partner!: boolean

  @Column
  lead_creator!: boolean

  @Column
  lead_source!: boolean

  @Column
  team_member!: boolean
  @BelongsTo(() => Module)
  public module: Module
  @HasMany(() => RuleAccess)
  public rules: RuleAccess[]
}
