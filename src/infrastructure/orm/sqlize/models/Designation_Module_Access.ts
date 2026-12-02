import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  Model,
  ForeignKey,
  PrimaryKey,
  BelongsTo,
} from 'sequelize-typescript'
import {Module} from './Module'
import { CommonModel } from '../commonModel'
import { MJobRoles } from './MJobRoles'
import { Designation } from './Designation'

@Table({
  tableName: 'designation_module_access',
  schema: CRM_SCHEMA,
})
export default class DesignationModuleAccess extends CommonModel {
  @ForeignKey(() => MJobRoles)
  @Column({ field: 'job_role_id' })
  jobRoleId!: number

  @ForeignKey(() => Designation)
  @Column({ field: 'designation_id' })
  designationId!: number

  @ForeignKey(() => Module)
  @Column({ field: 'module_id' })
  moduleId!: number

  @Column({ field: 'can_view' })
  canView!: boolean

  @Column({ field: 'can_update' })
  canUpdate!: boolean

  @Column({ field: 'can_create' })
  canCreate!: boolean

  @Column({ field: 'can_delete' })
  canDelete!: boolean

  // HRMS: same Approve / Verify / Export flags as employee_module_access, so a template can be applied 1:1
  @Column({ field: 'can_approve', defaultValue: false })
  canApprove!: boolean

  @Column({ field: 'can_verify', defaultValue: false })
  canVerify!: boolean

  @Column({ field: 'can_export', defaultValue: false })
  canExport!: boolean

  @BelongsTo(() => MJobRoles)
  jobRole!: MJobRoles

  @BelongsTo(() => Designation)
  designation!: Designation

  @BelongsTo(() => Module)
  module!: Module
}
