import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Table, Column, DataType, HasMany, ForeignKey, BelongsTo } from 'sequelize-typescript'
import DesignationModuleAccess from './Designation_Module_Access'
import { CommonModelMasters } from '../commonModel'
import { Rule } from './Rule'
import { Module_Name } from '@/infrastructure/configs/constants/enums'

@Table({
  tableName: 'm_module',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Module extends CommonModelMasters {
  @Column
  name!: string

  @Column
  tab!: string

  @Column
  type!: string

  @Column({ defaultValue: Module_Name.CRM })
  module_name!: Module_Name

  @ForeignKey(() => Module)
  @Column
  parent_id?: number

  @BelongsTo(() => Module, { foreignKey: 'parent_id', as: 'parent' })
  parent?: Module

  @HasMany(() => Module, { foreignKey: 'parent_id', as: 'children' })
  children?: Module[]

  @Column({ defaultValue: 1 })
  is_active!: number

  /** Stable module key used by the API guard, e.g. hrms.leave.request (unique) */
  @Column({ type: DataType.STRING(100), allowNull: true })
  code?: string | null

  @HasMany(() => DesignationModuleAccess)
  accesses!: DesignationModuleAccess[]

  @HasMany(() => Rule)
  rules: Rule[]
}
