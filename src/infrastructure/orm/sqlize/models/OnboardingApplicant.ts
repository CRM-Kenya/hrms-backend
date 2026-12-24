import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Designation } from './Designation'
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Department } from './Department'
import { Employee } from './Employee'
import { HrBulkUploadLog } from './HrBulkUploadLog'
import { HrGeneratedLetter } from './HrGeneratedLetter'
import { MCity } from './MCity'
import { MCountries } from './MCountries'
import { MJobRoles } from './MJobRoles'
import { MOffices } from './MOffices'
import { MState } from './MState'
import { OnboardingBatchApplicant } from './OnboardingBatchApplicant'

/**
 * B205 - Onboarding and Confirmation
 * Applicants to be onboarded (Add Applicant / Add Bulk). Converted into an `employees` row when onboarding completes.
 */
@Table({
  tableName: 'onboarding_applicants',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class OnboardingApplicant extends CommonModel {
  /** Title */
  @Column({ type: DataType.STRING(20), allowNull: true })
  title: string | null

  /** First name */
  @Column({ type: DataType.STRING(50), allowNull: false })
  first_name: string

  /** Last name */
  @Column({ type: DataType.STRING(50), allowNull: false })
  last_name: string

  /** Email */
  @Column({ type: DataType.STRING(150), allowNull: false })
  email: string

  /** Address */
  @Column({ type: DataType.TEXT, allowNull: true })
  address: string | null

  /** Country */
  @ForeignKey(() => MCountries)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  country_id: number | null

  /** State / county */
  @ForeignKey(() => MState)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  state_id: number | null

  /** City */
  @ForeignKey(() => MCity)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  city_id: number | null

  /** [PENDING CONFIRMATION] Region (master mapping pending clarification) */
  @Column({ type: DataType.STRING(100), allowNull: true })
  region: string | null

  /** National ID */
  @Column({ type: DataType.STRING(50), allowNull: true })
  national_id: string | null

  /** Postal address */
  @Column({ type: DataType.STRING(150), allowNull: true })
  postal_address: string | null

  /** Branch (Nairobi, Mombasa) */
  @ForeignKey(() => MOffices)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  office_id: number | null

  /** Role / Position */
  @ForeignKey(() => MJobRoles)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  job_role_id: number | null

  /** Pay grade = pay group (designation) */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  designation_id: number | null

  /** Reporting line */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  reporting_line_id: number | null

  /** Department */
  @ForeignKey(() => Department)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  department_id: number | null

  /** Phone number */
  @Column({ type: DataType.STRING(20), allowNull: true })
  phone_number: string | null

  /** Gender */
  @Column({ type: DataType.ENUM('male', 'female', 'other'), allowNull: true })
  gender: 'male' | 'female' | 'other' | null

  /** Date of birth */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  date_of_birth: string | null

  /** Resumption date */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  resumption_date: string | null

  /** [PENDING CONFIRMATION] Employment status (value list pending clarification) */
  @Column({ type: DataType.STRING(30), allowNull: true })
  employment_status: string | null

  /** Basic monthly amount */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  basic_monthly_amount: number | null

  /** Annual leave days */
  @Column({ type: DataType.DECIMAL(6,2), allowNull: true })
  annual_leave_days: number | null

  /** Resignation notice period (days) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  resignation_notice_period: number | null

  /** In lieu of notice amount */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  in_lieu_of_notice_amount: number | null

  /** Send offer letter to applicant */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  send_offer_letter: number

  /** Offer status */
  @Column({ type: DataType.ENUM('not_sent', 'pending', 'accepted', 'rejected', 'expired'), allowNull: false, defaultValue: 'not_sent' })
  offer_status: 'not_sent' | 'pending' | 'accepted' | 'rejected' | 'expired'

  /** Onboarding progress % */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  progress_percent: number

  /** Assigned buddy */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  buddy_employee_id: number | null

  /** Employee created from this applicant */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  employee_id: number | null

  /** Add Applicant / Add Bulk / external sync */
  @Column({ type: DataType.ENUM('manual', 'bulk', 'sync'), allowNull: false, defaultValue: 'manual' })
  source: 'manual' | 'bulk' | 'sync'

  /** organization of the record (null: shared by every organization) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Upload batch */
  @ForeignKey(() => HrBulkUploadLog)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  bulk_upload_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => MCountries, 'country_id')
  country: MCountries

  @BelongsTo(() => MState, 'state_id')
  state: MState

  @BelongsTo(() => MCity, 'city_id')
  city: MCity

  @BelongsTo(() => MOffices, 'office_id')
  office: MOffices

  @BelongsTo(() => MJobRoles, 'job_role_id')
  job_role: MJobRoles

  @BelongsTo(() => Employee, 'reporting_line_id')
  reporting_line: Employee

  @BelongsTo(() => Department, 'department_id')
  department: Department

  @BelongsTo(() => Employee, 'buddy_employee_id')
  buddy_employee: Employee

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => HrBulkUploadLog, 'bulk_upload_id')
  bulk_upload: HrBulkUploadLog

  @HasMany(() => HrGeneratedLetter, 'applicant_id')
  hr_generated_letters: HrGeneratedLetter[]

  @HasMany(() => OnboardingBatchApplicant, 'applicant_id')
  onboarding_batch_applicants: OnboardingBatchApplicant[]

  @BelongsTo(() => Designation, 'designation_id')
  designation: Designation
}
