import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
  HasMany,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { Designation } from './Designation'
import { Department } from './Department'
import { EmpSalaryDetailsHistory } from './EmpSalaryDetailsHistory'
import { MPaygrade } from './MPaygrade'
import { EmployeePromotion } from './EmployeePromotion'

@Table({
  tableName: 'employees_history',
  schema: CRM_SCHEMA,
  timestamps: true,
})
export class EmployeesHistory extends CommonModel {
  @ForeignKey(() => Employee)
  @Column
  emp_id!: number

  @ForeignKey(() => Designation)
  @Column
  designation_id!: number

  @ForeignKey(() => Department)
  @Column
  department_id!: number

  @ForeignKey(() => Employee)
  @Column({ allowNull: true })
  supervisor_id?: number

  @ForeignKey(() => Designation)
  @Column({ allowNull: true })
  direct_supervisor_id?: number

  @Column(DataType.STRING)
  basic_salary?: string

  @Column(DataType.STRING)
  gross_salary?: string

  @Column(DataType.DATE)
  effective_end_date!: string

  @Column({ defaultValue: 1 })
  is_timesheet?: number

  @BelongsTo(() => Employee, { foreignKey: 'emp_id' })
  employee!: Employee

  @BelongsTo(() => Designation, { foreignKey: 'designation_id' })
  designation!: Designation

  @BelongsTo(() => Department, { foreignKey: 'department_id' })
  department!: Department

  @BelongsTo(() => Employee, { foreignKey: 'supervisor_id' })
  supervisor?: Employee

  @BelongsTo(() => Designation, { foreignKey: 'direct_supervisor_id' })
  directSupervisor?: Designation

  @BelongsTo(() => Employee, { foreignKey: 'created_by' })
  createdByEmployee!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'updated_by' })
  updatedByEmployee?: Employee

   @HasMany(() => EmpSalaryDetailsHistory)
    employeeHistory!: EmpSalaryDetailsHistory[]

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Paygrade at the time of the snapshot */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  paygrade_id: number | null

  /** Why the snapshot was taken */
  @Column({ type: DataType.ENUM('promotion', 'redeployment', 'salary_revision', 'confirmation', 'other'), allowNull: true })
  change_type: 'promotion' | 'redeployment' | 'salary_revision' | 'confirmation' | 'other' | null

  /** Promotion that produced the snapshot */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  promotion_id: number | null

  @BelongsTo(() => MPaygrade, 'paygrade_id')
  paygrade: MPaygrade

  @BelongsTo(() => EmployeePromotion, 'promotion_id')
  promotion: EmployeePromotion
}
