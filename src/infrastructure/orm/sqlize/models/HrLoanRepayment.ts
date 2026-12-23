import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrLoanRequest } from './HrLoanRequest'
import { Employee } from './Employee'

export type TRepaymentStatus = 'due' | 'paid' | 'liquidated'

/** B201 Loan Management: one monthly deduction of a booked loan. Payroll takes the installments due in its month. */
@Table({ tableName: 'hr_loan_repayments', timestamps: true, underscored: true })
export class HrLoanRepayment extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  loan_request_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.SMALLINT.UNSIGNED, allowNull: false })
  installment_no: number

  /** first day of the month of the deduction */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  due_month: string

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  principal: number

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  interest: number

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  amount: number

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false, defaultValue: 0 })
  balance_after: number

  @Column({ type: DataType.ENUM('due', 'paid', 'liquidated'), allowNull: false, defaultValue: 'due' })
  status: TRepaymentStatus

  @Column({ type: DataType.DATEONLY, allowNull: true })
  paid_on: string | null

  @Column({ type: DataType.STRING(50), allowNull: true })
  payroll_ref: string | null

  @BelongsTo(() => HrLoanRequest, { foreignKey: 'loan_request_id', constraints: false })
  loan: HrLoanRequest

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', constraints: false })
  employee: Employee
}
