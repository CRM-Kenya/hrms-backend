import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Currency } from './Currency'
import { Designation } from './Designation'
import { EmployeeContract } from './EmployeeContract'
import { EmployeePromotion } from './EmployeePromotion'
import { EmployeeRedeploymentRequest } from './EmployeeRedeploymentRequest'
import { HrPolicyPaygrade } from './HrPolicyPaygrade'
import { OnboardingApplicant } from './OnboardingApplicant'

/**
 * B103 - System Control
 * Paygrade master (e.g. Associate 1, Senior Associate 2, Manager 1). Each paygrade belongs to a Pay Group, which is mapped to the existing m_designation.
 */
@Table({
  tableName: 'm_paygrade',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class MPaygrade extends CommonModel {
  /** Paygrade name shown in all paygrade pickers */
  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string

  /** Short unique code */
  @Column({ type: DataType.STRING(20), allowNull: false })
  code: string

  /** Pay Group this paygrade belongs to (existing designation master) */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  designation_id: number

  /** Ordering within the pay group (1 = lowest) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  rank_order: number | null

  /** Lower bound of the salary band (optional) */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  min_annual_gross: number | null

  /** Upper bound of the salary band (optional) */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  max_annual_gross: number | null

  /** Currency of the salary band */
  @ForeignKey(() => Currency)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  currency_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Designation, 'designation_id')
  designation: Designation

  @BelongsTo(() => Currency, 'currency_id')
  currency: Currency

  @HasMany(() => HrPolicyPaygrade, 'paygrade_id')
  hr_policy_paygrades: HrPolicyPaygrade[]

  @HasMany(() => OnboardingApplicant, 'paygrade_id')
  onboarding_applicants: OnboardingApplicant[]

  @HasMany(() => EmployeeContract, 'paygrade_id')
  employee_contracts: EmployeeContract[]

  @HasMany(() => EmployeePromotion, 'current_paygrade_id')
  employee_promotions_by_current_paygrade: EmployeePromotion[]

  @HasMany(() => EmployeePromotion, 'new_paygrade_id')
  employee_promotions_by_new_paygrade: EmployeePromotion[]

  @HasMany(() => EmployeeRedeploymentRequest, 'proposed_paygrade_id')
  employee_redeployment_requests: EmployeeRedeploymentRequest[]
}
