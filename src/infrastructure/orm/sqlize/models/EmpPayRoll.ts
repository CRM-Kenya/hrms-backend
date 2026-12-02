import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'

@Table({
  tableName: 'emp_payroll',
  schema: CRM_SCHEMA,
  timestamps: false,
})
export class EmpPayRoll extends CommonModel {
  @Column
  basic!: string

  @Column
  hra!: string

  @Column
  car_allowance!: string

  @Column
  cross_selling_allowance!: string

  @Column
  net_salary!: string

  @Column
  total_salary!: string

  @Column
  gross_salary!: string

  @Column
  other_deduction!: string

  @Column
  bank_charge!: string

  /** Informational NITA (KES); not part of net pay deduction logic on this server. */
  @Column
  nita!: string

  @Column
  staff_welfare!: string


  @Column
  other_allowance!: string

  @Column
  bonus!: string

  @Column
  absent_days!: string

  @Column
  payable_days!: string

  @Column
  advance!: string

  @Column
  loans!: string

  @Column
  emp_worked_days!: string

  @Column
  total_leave_days!: string

  @Column
  total_working_days!: string

  @Column
  effective_month!: string

  @Column
  public payroll_run: number

  @Column
  public verified: number

  @Column
  public approved: number

  @Column
  unattended_days!: string

  @Column
  unattended_salary!: string

  @Column
  emp_nssf!: string

  /** Employee NSSF Tier I contribution (KES). */
  @Column
  nssf_tire_one!: string

  /** Employee NSSF Tier II contribution (KES). */
  @Column
  nssf_tire_two!: string

  @Column
  emp_paye!: string

  @Column
  emp_housig!: string

  @Column
  emp_shif!: string

  /** Occupational pension (employee); typically 5% of basic — mirrors `emp_pension`. */
  @Column
  pension!: string

  /** Employee pension contribution (5% of basic from salary details). */
  @Column
  emp_pension!: string

  /** Employer pension contribution (5% of basic). */
  @Column
  org_pension!: string

  @Column
  emp_total_deduction!: string

  @Column
  org_nssf!: string

  @Column
  org_housing!: string

  @Column
  relief_housing!: string

  @Column
  relief_shif!: string

  @Column
  relief_nssf!: string

  @Column
  tax_relief!: string

  @Column
  gross_taxable!: string

  @Column
  exchange_rate!: string

  @Column
  currency_id!: string

  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @Column
  emp_code?: string

  @Column
  designation_id?: number

  @Column
  department_id?: number

  @Column
  sponsor_id?: number

  @BelongsTo(() => Employee)
  public employee: Employee

}
