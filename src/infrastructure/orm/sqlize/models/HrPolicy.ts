import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, ForeignKey, HasMany, HasOne, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ApprovalRequest } from './ApprovalRequest'
import { ApprovalWorkflow } from './ApprovalWorkflow'
import { EmployeeConfirmation } from './EmployeeConfirmation'
import { EmployeePromotion } from './EmployeePromotion'
import { EmployeeRequisitionBalance } from './EmployeeRequisitionBalance'
import { ExitRequest } from './ExitRequest'
import { HrConfirmationPolicyDetail } from './HrConfirmationPolicyDetail'
import { HrExitPolicyDetail } from './HrExitPolicyDetail'
import { HrExitPolicyInitiator } from './HrExitPolicyInitiator'
import { HrExpensePolicyDetail } from './HrExpensePolicyDetail'
import { HrLeavePolicyDetail } from './HrLeavePolicyDetail'
import { HrLoanPolicyDetail } from './HrLoanPolicyDetail'
import { HrNotificationSetting } from './HrNotificationSetting'
import { HrPolicyCurrency } from './HrPolicyCurrency'
import { HrPolicyCustomField } from './HrPolicyCustomField'
import { HrPolicyDepartment } from './HrPolicyDepartment'
import { HrPolicyDesignation } from './HrPolicyDesignation'
import { HrPolicyMetadata } from './HrPolicyMetadata'
import { HrPolicyPaygrade } from './HrPolicyPaygrade'
import { HrServicePolicyDetail } from './HrServicePolicyDetail'
import { LeaveDayAdjustmentEmployee } from './LeaveDayAdjustmentEmployee'
import { LeaveDayAdjustmentPolicy } from './LeaveDayAdjustmentPolicy'
import { OnboardingBatch } from './OnboardingBatch'
import { RequisitionRequest } from './RequisitionRequest'

/**
 * B105 - HR Policy Framework
 * Common Policy Master for every HRMS module ("one common table and pivots"). Holds the attributes shared by Leave, Exit, Confirmation, Expense, Overtime, Service-Requisition, Loan and Promotion policies; type-specific attributes live in 1:1 extension tables.
 */
@Table({
  tableName: 'hr_policies',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class HrPolicy extends CommonModel {
  /** System generated policy code */
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  /** Module the policy belongs to */
  @Column({ type: DataType.ENUM('leave', 'exit', 'confirmation', 'expense', 'overtime', 'service', 'loan', 'promotion'), allowNull: false })
  policy_type: 'leave' | 'exit' | 'confirmation' | 'expense' | 'overtime' | 'service' | 'loan' | 'promotion'

  /** Policy title / name */
  @Column({ type: DataType.STRING(120), allowNull: false })
  title: string

  /** Policy description */
  @Column({ type: DataType.STRING(500), allowNull: true })
  description: string | null

  /** Who the policy covers / target employees */
  @Column({ type: DataType.ENUM('confirmed', 'unconfirmed', 'both'), allowNull: false, defaultValue: 'both' })
  employee_category: 'confirmed' | 'unconfirmed' | 'both'

  /** Approval workflow applied to requests raised under this policy */
  @ForeignKey(() => ApprovalWorkflow)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  approval_workflow_id: number | null

  /** Visibility: policy visible to all employees */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_visible_to_all: number

  /** Proof / file upload required when applying */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  require_proof: number

  /** Policy condition: Splittable */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_splittable: number

  /** Policy condition: Accrued */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_accrued: number

  /** Policy condition: Prorated */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_prorated: number

  /** 1 = applies to all paygrades / pay groups (no pivot rows needed) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  apply_all_paygrades: number

  /** 1 = applies to all departments (no pivot rows needed) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  apply_all_departments: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => ApprovalWorkflow, 'approval_workflow_id')
  approval_workflow: ApprovalWorkflow

  @HasMany(() => ApprovalRequest, 'policy_id')
  approval_requests: ApprovalRequest[]

  @HasMany(() => HrPolicyPaygrade, 'policy_id')
  hr_policy_paygrades: HrPolicyPaygrade[]

  @HasMany(() => HrPolicyDepartment, 'policy_id')
  hr_policy_departments: HrPolicyDepartment[]

  @HasMany(() => HrPolicyDesignation, 'policy_id')
  hr_policy_designations: HrPolicyDesignation[]

  @HasMany(() => HrPolicyMetadata, 'policy_id')
  hr_policy_metadata: HrPolicyMetadata[]

  @HasMany(() => HrNotificationSetting, 'policy_id')
  hr_notification_settings: HrNotificationSetting[]

  @HasMany(() => HrLeavePolicyDetail, 'policy_id')
  hr_leave_policy_details_by_policy: HrLeavePolicyDetail[]

  /** B107: leave settings of a leave policy (1:1) */
  @HasOne(() => HrLeavePolicyDetail, 'policy_id')
  leave_detail: HrLeavePolicyDetail

  @HasMany(() => HrLeavePolicyDetail, 'dependent_policy_id')
  hr_leave_policy_details_by_dependent_policy: HrLeavePolicyDetail[]

  @HasMany(() => LeaveDayAdjustmentPolicy, 'policy_id')
  leave_day_adjustment_policies: LeaveDayAdjustmentPolicy[]

  @HasMany(() => LeaveDayAdjustmentEmployee, 'policy_id')
  leave_day_adjustment_employees: LeaveDayAdjustmentEmployee[]

  @HasMany(() => ExitRequest, 'policy_id')
  exit_requests: ExitRequest[]

  @HasMany(() => HrExitPolicyDetail, 'policy_id')
  hr_exit_policy_details: HrExitPolicyDetail[]

  @HasMany(() => HrExitPolicyInitiator, 'policy_id')
  hr_exit_policy_initiators: HrExitPolicyInitiator[]

  @HasMany(() => OnboardingBatch, 'confirmation_policy_id')
  onboarding_batches: OnboardingBatch[]

  @HasMany(() => EmployeeConfirmation, 'policy_id')
  employee_confirmations: EmployeeConfirmation[]

  @HasMany(() => HrConfirmationPolicyDetail, 'policy_id')
  hr_confirmation_policy_details: HrConfirmationPolicyDetail[]

  @HasMany(() => HrExpensePolicyDetail, 'policy_id')
  hr_expense_policy_details: HrExpensePolicyDetail[]

  @HasMany(() => HrPolicyCurrency, 'policy_id')
  hr_policy_currencies: HrPolicyCurrency[]

  @HasMany(() => HrServicePolicyDetail, 'policy_id')
  hr_service_policy_details: HrServicePolicyDetail[]

  @HasMany(() => HrPolicyCustomField, 'policy_id')
  hr_policy_custom_fields: HrPolicyCustomField[]

  @HasMany(() => RequisitionRequest, 'policy_id')
  requisition_requests: RequisitionRequest[]

  @HasMany(() => EmployeeRequisitionBalance, 'policy_id')
  employee_requisition_balances: EmployeeRequisitionBalance[]

  @HasMany(() => EmployeePromotion, 'policy_id')
  employee_promotions: EmployeePromotion[]

  @HasMany(() => HrLoanPolicyDetail, 'policy_id')
  hr_loan_policy_details: HrLoanPolicyDetail[]
}
