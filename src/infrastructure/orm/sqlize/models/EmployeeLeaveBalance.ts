import {
  Table,
  Column,
  ForeignKey,
  BelongsTo,
  DataType,
} from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { HrPolicy } from './HrPolicy'

@Table({
  tableName: 'employee_leave_balance',
  timestamps: false,
})
export class EmployeeLeaveBalance extends CommonModel {
  @ForeignKey(() => Employee)
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    // unique per emp_id + policy_id + year (B107), several rows per employee
    allowNull: false,
  })
  emp_id!: number

  @Column({
    type: DataType.DECIMAL(5, 2),
    allowNull: false,
    defaultValue: 0.00,
  })
  leave_balance!: number

  @BelongsTo(() => Employee, { foreignKey: 'emp_id', as: 'employee' })
  employee!: Employee

  @BelongsTo(() => Employee, { foreignKey: 'created_by', as: 'creator' })
  creator?: Employee

  @BelongsTo(() => Employee, { foreignKey: 'updated_by', as: 'updater' })
  updater?: Employee

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Leave policy */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Leave year */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  year: number | null

  /** Entitlement from the paygrade setting */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false, defaultValue: 0 })
  entitled_days: number

  /** Days accrued to date */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false, defaultValue: 0 })
  accrued_days: number

  /** Approved days taken */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false, defaultValue: 0 })
  used_days: number

  /** Days in pending requests */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false, defaultValue: 0 })
  pending_days: number

  /** Days rolled over from last year */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false, defaultValue: 0 })
  rollover_days: number

  /** Rollover expiry */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  rollover_expiry_date: string | null

  /** Net Additional Leave Days */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false, defaultValue: 0 })
  additional_days: number

  /** Reserved Leave Days */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: false, defaultValue: 0 })
  reserved_days: number

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
