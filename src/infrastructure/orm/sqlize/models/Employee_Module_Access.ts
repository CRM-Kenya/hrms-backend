import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
    Table,
    Column,
    DataType,
    ForeignKey,
    BelongsTo,
    HasMany,
  } from 'sequelize-typescript'
  import {Module} from './Module'
  import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { Designation } from './Designation'
import { Department } from './Department'
import { MJobRoles } from './MJobRoles'
import { EmployeeModuleAccessServiceLine } from './EmployeeModuleAccessServiceLine'
import DesignationModuleAccess from './Designation_Module_Access'

export const PEOPLE_SCOPES = ['SELF', 'HIERARCHY', 'ALL'] as const
export const SERVICE_SCOPES = [
  'ANY',
  'DEPARTMENT_LINES',
  'INCHARGE_LINES',
  'LISTED',
] as const
export const SCOPE_JOINS = ['AND', 'OR'] as const

export type PeopleScope = (typeof PEOPLE_SCOPES)[number]
export type ServiceScope = (typeof SERVICE_SCOPES)[number]
export type ScopeJoin = (typeof SCOPE_JOINS)[number]
  
  @Table({
    tableName: 'employee_module_access',
  schema: CRM_SCHEMA,
  })
  export default class EmployeeModuleAccess extends CommonModel {
    // emp_id is mandatory; designation_id / department_id / job_role_id are optional
    @ForeignKey(() => Employee)
    @Column({ field: 'emp_id', type: DataType.INTEGER, allowNull: false })
    empId!: number

    @ForeignKey(() => Designation)
    @Column({ field: 'designation_id', type: DataType.INTEGER, allowNull: true })
    designationId!: number | null

    @ForeignKey(() => Department)
    @Column({ field: 'department_id', type: DataType.INTEGER, allowNull: true })
    departmentId!: number | null

    @ForeignKey(() => MJobRoles)
    @Column({ field: 'job_role_id', type: DataType.INTEGER, allowNull: true })
    jobRoleId!: number | null
  
    // NULL = every module
    @ForeignKey(() => Module)
    @Column({ field: 'module_id', type: DataType.INTEGER, allowNull: true })
    moduleId!: number | null
  
    @Column({ field: 'can_view' })
    canView!: boolean
  
    @Column({ field: 'can_update' })
    canUpdate!: boolean
  
    @Column({ field: 'can_create' })
    canCreate!: boolean
  
    @Column({ field: 'can_delete' })
    canDelete!: boolean

    @Column({ field: 'can_approve', defaultValue: false })
    canApprove!: boolean

    @Column({ field: 'can_verify', defaultValue: false })
    canVerify!: boolean

    @Column({ field: 'can_export', defaultValue: false })
    canExport!: boolean

    @Column({
      field: 'people_scope',
      type: DataType.ENUM(...PEOPLE_SCOPES),
      defaultValue: 'SELF',
    })
    peopleScope!: PeopleScope

    @Column({
      field: 'service_scope',
      type: DataType.ENUM(...SERVICE_SCOPES),
      defaultValue: 'ANY',
    })
    serviceScope!: ServiceScope

    @Column({
      field: 'scope_join',
      type: DataType.ENUM(...SCOPE_JOINS),
      defaultValue: 'AND',
    })
    scopeJoin!: ScopeJoin

    @Column({ field: 'permission_priority', defaultValue: 0 })
    permissionPriority!: number

    @Column({ field: 'is_active', defaultValue: 1 })
    isActive!: number

    @Column({ field: 'effective_from', type: DataType.DATEONLY, allowNull: true })
    effectiveFrom!: string | null

    @Column({ field: 'effective_to', type: DataType.DATEONLY, allowNull: true })
    effectiveTo!: string | null

    @Column({ field: 'notes', type: DataType.STRING(500), allowNull: true })
    notes!: string | null

    // HRMS: traceability of "apply job role / designation template" and "copy permission"
    @Column({ field: 'template_access_id', type: DataType.INTEGER, allowNull: true })
    templateAccessId!: number | null

    @Column({ field: 'copied_from_emp_id', type: DataType.INTEGER.UNSIGNED, allowNull: true })
    copiedFromEmpId!: number | null

    @BelongsTo(() => DesignationModuleAccess, { foreignKey: 'template_access_id', as: 'templateAccess' })
    templateAccess!: DesignationModuleAccess

    @BelongsTo(() => Employee, { foreignKey: 'copied_from_emp_id', as: 'copiedFromEmployee' })
    copiedFromEmployee!: Employee
  
    @BelongsTo(() => Employee)
    employee!: Employee
  
    @BelongsTo(() => Module)
    module!: Module

    @BelongsTo(() => Designation)
    designation!: Designation

    @BelongsTo(() => Department)
    department!: Department

    @BelongsTo(() => MJobRoles)
    jobRole!: MJobRoles

    @HasMany(() => EmployeeModuleAccessServiceLine)
    serviceLines!: EmployeeModuleAccessServiceLine[]
  }
