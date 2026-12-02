import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { Designation } from './Designation'
import { Department } from './Department'
import DesignationModuleAccess from './Designation_Module_Access'

@Table({
  tableName: 'm_job_roles',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class MJobRoles extends CommonModelMasters {
  @Column
  public name: string

  @ForeignKey(() => Designation)
  @Column
  public designation_id: number

  @ForeignKey(() => Department)
  @Column
  public department_id: number

  @BelongsTo(() => Department, 'department_id')
  public department: Department

  @BelongsTo(() => Designation, 'designation_id')
  public designation: Designation
  
  @HasMany(() => DesignationModuleAccess)
  designationModuleAccess: DesignationModuleAccess[]

  @Column
  public is_active?: number
}

