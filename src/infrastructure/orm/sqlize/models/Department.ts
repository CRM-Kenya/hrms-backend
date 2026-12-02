import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { DepartmentDesignations } from './DepartmentDesignations'
import { RuleAccess } from './RuleAccess'
import { DepartmentEmployees } from './DepartmentEmployees'
import { Employee } from './Employee'

@Table({
  tableName: 'm_department',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class Department extends CommonModelMasters {
  @Column({
    allowNull: false,
    type: 'VARCHAR(50)',
  })
  name: string

  @Column
  code: number

  @Column
  is_active: number

  @HasMany(() => DepartmentDesignations)
  designation: DepartmentDesignations[]

  @HasMany(() => DepartmentEmployees)
  employees: DepartmentEmployees[]

  @HasMany(() => RuleAccess)
  departmentRule: RuleAccess[]

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Head of Department */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  hod_employee_id: number | null

  @BelongsTo(() => Employee, 'hod_employee_id')
  hod_employee: Employee
}
