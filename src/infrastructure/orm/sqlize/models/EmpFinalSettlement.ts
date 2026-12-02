import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  HasMany,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { EmpFinalSettlementAllowance } from './EmpFinalSettlementAllowance'
import { EmpSettlementRecruitmentExpenses } from './EmpSettlementRecruitmentExpenses'

@Table({
  tableName: 'emp_final_settlement',
  timestamps: false,
})
export class EmpFinalSettlement extends CommonModel {
  @ForeignKey(() => Employee)
  @Column
  employee_id!: number

  @Column
  effective_month?: string

  @Column
  emp_code?: string

  @Column
  designation_id?: number

  @Column
  department_id?: number

  @Column
  basic?: string

  @Column
  hra?: string

  @Column
  car_allowance?: string

  @Column
  cross_selling_allowance?: string

  @Column
  total_salary?: string

  @Column
  gross_salary?: string

  @Column
  other_deduction?: string

  @Column
  bank_charge?: string

  @Column
  nita?: string

  @Column
  staff_welfare?: string


  @Column
  advance?: string

  @Column
  loans?: string

  @Column
  other_allowance?: string

  @Column
  bonus?: string

  @Column
  emp_nssf?: string

  @Column
  nssf_tire_one?: string

  @Column
  nssf_tire_two?: string

  @Column
  emp_paye?: string

  @Column
  paye_charged?: string

  @Column
  emp_housig?: string

  @Column
  emp_shif?: string

  @Column
  pension?: string

  @Column
  emp_pension?: string

  @Column
  org_pension?: string

  @Column
  emp_total_deduction?: string

  @Column
  org_nssf?: string

  @Column
  org_housing?: string

  @Column
  relief_housing?: string

  @Column
  relief_shif?: string

  @Column
  relief_nssf?: string

  @Column
  tax_relief?: string

  @Column
  gross_taxable?: string

  @Column
  exchange_rate?: string

  @Column
  currency_id?: number

  @Column
  sponsor_id?: number

  @Column
  date_of_joining!: string

  @Column
  reviewed_at!: string

  @Column
  rejected_at!: Date

  @Column
  approved_at!: Date

  @Column
  final_approved_at!: string

  @Column
  last_working_day!: string

  @Column
  payroll_from!: string

  @Column
  payroll_to!: string

  @Column
  total_working_days!: string

  @Column
  total_allowance!: string

  @Column
  indemnity_pay!: string

  @Column
  total_leave_balance!: string

  @Column
  total_leave_pay!: string

  @Column
  final_settlement_amount!: string

  @Column
  recruitment_expenses!: string

  @Column
  net_salary!: string

  @Column
  remarks!: string

  @Column
  is_active!: number

  @Column
  is_final_approver!: number

  @ForeignKey(() => Employee)
  @Column
  created_by!: number

  @ForeignKey(() => Employee)
  @Column
  reviewed_by!: number

   @ForeignKey(() => Employee)
  @Column
  rejected_by!: number

  @ForeignKey(() => Employee)
  @Column
  approved_by!: number

   @ForeignKey(() => Employee)
  @Column
  final_approved_by!: number

  @ForeignKey(() => Employee)
  @Column
  updated_by!: number

  @BelongsTo(() => Employee, 'employee_id')
  employee!: Employee

  @BelongsTo(() => Employee, 'created_by')
  createdBy?: Employee

  @BelongsTo(() => Employee, 'reviewed_by')
  reviewedBy?: Employee

   @BelongsTo(() => Employee, 'rejected_by')
  rejectedBy?: Employee

  @BelongsTo(() => Employee, 'approved_by')
  approvedBy?: Employee

  @BelongsTo(() => Employee, 'final_approved_by')
  finalApprovedBy?: Employee

  @BelongsTo(() => Employee, 'updated_by')
  updatedBy?: Employee

  @HasMany(() => EmpFinalSettlementAllowance)
  allowances!: EmpFinalSettlementAllowance[]

  @HasMany(() => EmpSettlementRecruitmentExpenses)
  recruitmentExpenses!: EmpSettlementRecruitmentExpenses[]
}
