import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { AssignSpaceDesignation } from './AssignSpaceDesignation'
import DesignationModuleAccess from './Designation_Module_Access'
import { DepartmentDesignations } from './DepartmentDesignations'
import { Designation_Rates } from './Designation_Rates'
import { MJobRoles } from './MJobRoles'

@Table({
  tableName: 'm_designation',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Designation extends CommonModelMasters {
  @Column({
    allowNull: false,
    type: 'VARCHAR(50)',
  })
  name: string

  @Column
  public code: string

  @Column({
    allowNull: false,
  })
  public level!: '1' | '2' | '3' | '4' | '5' | '6'

  @Column
  public is_active: number

  @Column({
    allowNull: true,
    type: 'VARCHAR(250)',
  })
  public leave_eligible?: string

  @HasMany(() => AssignSpaceDesignation)
  assignSpaceDesignations!: AssignSpaceDesignation[]

  // @HasMany(() => DesignationModuleAccess)
  // designationModuleAccess: DesignationModuleAccess[]

  @HasMany(() => DepartmentDesignations)
  departments: DepartmentDesignations[]

  @HasMany(() => Designation_Rates)
  rates: Designation_Rates[]

  @HasMany(() => MJobRoles)
  jobRoles: MJobRoles[]
}
