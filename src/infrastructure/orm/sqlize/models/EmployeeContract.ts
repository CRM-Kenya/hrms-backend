import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Currency } from './Currency'
import { Designation } from './Designation'
import { Employee } from './Employee'
import { EmployeeContractRequest } from './EmployeeContractRequest'
import { MPaygrade } from './MPaygrade'

/**
 * B202 - HRIS Management
 * Employee contract history (Contract Information tab): contract dates, pay group, paygrade and gross. Drives "Expiring contracts" and leave proration "By Contract Start Date".
 */
@Table({
  tableName: 'employee_contracts',
  timestamps: true,
  underscored: true,
})
export class EmployeeContract extends CommonModel {
  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** [PENDING CONFIRMATION] Contract type (existing employees.emp_contract_type values 'permanent','temporary'; fixed-term etc. pending clarification) */
  @Column({ type: DataType.STRING(30), allowNull: false })
  contract_type: string

  /** Contract Start Date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  contract_start_date: string

  /** Contract end date (NULL = open ended) */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  contract_end_date: string | null

  /** Start Date of Employment */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  employment_start_date: string | null

  /** Pay Group */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  designation_id: number | null

  /** Pay Grade */
  @ForeignKey(() => MPaygrade)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  paygrade_id: number | null

  /** Annual/Gross Salary */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  annual_gross_salary: number | null

  /** Salary currency */
  @ForeignKey(() => Currency)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  currency_id: number | null

  /** Current contract */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_current: number

  /** Remarks */
  @Column({ type: DataType.TEXT, allowNull: true })
  remarks: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => Designation, 'designation_id')
  designation: Designation

  @BelongsTo(() => MPaygrade, 'paygrade_id')
  paygrade: MPaygrade

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency

  @HasMany(() => EmployeeContractRequest, 'contract_id')
  employee_contract_requests: EmployeeContractRequest[]
}
