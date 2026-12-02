import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Designation } from './Designation'
import { Employee } from './Employee'
import { HrGeneratedLetter } from './HrGeneratedLetter'
import { HrPolicy } from './HrPolicy'
import { MPaygrade } from './MPaygrade'
import { Template } from './Template'

/**
 * B304 - Promotions Management
 * Promote Staff transactions. On approval the system updates employees, inserts employees_history and a new employee_contracts row.
 */
@Table({
  tableName: 'employee_promotions',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class EmployeePromotion extends CommonModel {
  /** Reference */
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  /** Promotion or salary review (HRMS.xlsx "Promotions/salary review") */
  @Column({ type: DataType.ENUM('promotion', 'salary_review'), allowNull: false, defaultValue: 'promotion' })
  review_type: 'promotion' | 'salary_review'

  /** Employee promoted */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Promotion Setting used (policy_type = promotion; carries the approval workflow) */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  policy_id: number | null

  /** Current Pay Group */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  current_designation_id: number | null

  /** Current Pay Grade */
  @ForeignKey(() => MPaygrade)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  current_paygrade_id: number | null

  /** Current Annual Gross */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  current_annual_gross: number | null

  /** New Pay Group */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  new_designation_id: number | null

  /** New Pay Grade */
  @ForeignKey(() => MPaygrade)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  new_paygrade_id: number

  /** New Annual Gross */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  new_annual_gross: number | null

  /** Edit Gross Pay? ticked */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_gross_edited: number

  /** Effective date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  effective_date: string

  /** Notify employee */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  notify_employee: number

  /** Promotion letter template */
  @ForeignKey(() => Template)
  @Column({ type: DataType.INTEGER, allowNull: true })
  letter_template_id: number | null

  /** Promotion letter generated */
  @ForeignKey(() => HrGeneratedLetter)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  letter_id: number | null

  /** Promotion status */
  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled', 'effected'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'cancelled' | 'effected'

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => Designation, 'current_designation_id')
  current_designation: Designation

  @BelongsTo(() => MPaygrade, 'current_paygrade_id')
  current_paygrade: MPaygrade

  @BelongsTo(() => Designation, 'new_designation_id')
  new_designation: Designation

  @BelongsTo(() => MPaygrade, 'new_paygrade_id')
  new_paygrade: MPaygrade

  @BelongsTo(() => Template, 'letter_template_id')
  letter_template: Template

  @BelongsTo(() => HrGeneratedLetter, 'letter_id')
  letter: HrGeneratedLetter
}
