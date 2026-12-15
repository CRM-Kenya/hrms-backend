import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Department } from './Department'
import { Designation } from './Designation'
import { Employee } from './Employee'
import { MJobRoles } from './MJobRoles'
import { MLocation } from './MLocation'
import { MOffices } from './MOffices'
import { MPaygrade } from './MPaygrade'
import { MRedeploymentReason } from './MRedeploymentReason'

/**
 * B202 - HRIS Management
 * Redeployment request (ODT: Apply for Redeployment / Redeployment History). Stores the proposed position; on approval the employee record is updated and an employees_history snapshot with change_type = redeployment is written.
 */
@Table({
  tableName: 'employee_redeployment_requests',
  timestamps: true,
  underscored: true,
})
export class EmployeeRedeploymentRequest extends CommonModel {
  /** Request reference */
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  /** Employee to be redeployed */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Employee or admin who raised the request */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  requested_by: number

  /** [PENDING CONFIRMATION] Redeployment scope, e.g. Intra-Subsidiary (value list PENDING CONFIRMATION - stored as m_hr_lookup code) */
  @Column({ type: DataType.STRING(30), allowNull: false })
  scope: string

  /** Proposed department */
  @ForeignKey(() => Department)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  department_id: number

  /** Proposed job role */
  @ForeignKey(() => MJobRoles)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  job_role_id: number

  /** Proposed supervisor */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  proposed_supervisor_id: number | null

  /** [PENDING CONFIRMATION] Proposed region (region master PENDING CONFIRMATION) */
  @Column({ type: DataType.STRING(100), allowNull: false })
  region: string

  /** Proposed location */
  @ForeignKey(() => MLocation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  location_id: number | null

  /** New location (branch) used by the bulk redeployment sheet */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  proposed_office_id: number | null

  /** New company (inter-subsidiary redeployment) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  proposed_organization_id: number | null

  @Column({ type: DataType.STRING(20), allowNull: true })
  contract_type: string | null

  @Column({ type: DataType.DATEONLY, allowNull: true })
  contract_end_date: string | null

  @Column({ type: DataType.STRING(100), allowNull: true })
  cost_center: string | null

  /** 1 = the employee keeps the confirmation status */
  @Column({ type: DataType.TINYINT, allowNull: true })
  retain_confirmation: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  countersigning_id: number | null

  /** 1 = goes through the approval workflow of the redeployment settings, 0 = applied at once */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  approval_required: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  notify_employee: number

  @Column({ type: DataType.STRING(150), allowNull: true })
  letter_template: string | null

  /** Proposed pay group (shown on the comparison screen) */
  @ForeignKey(() => Designation)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  proposed_designation_id: number | null

  /** Proposed pay grade */
  @ForeignKey(() => MPaygrade)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  proposed_paygrade_id: number | null

  /** Proposed gross salary */
  @Column({ type: DataType.DECIMAL(15,2), allowNull: true })
  proposed_gross_salary: number | null

  /** Proposed start date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  proposed_start_date: string

  /** Reason for redeployment */
  @ForeignKey(() => MRedeploymentReason)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  reason_id: number

  /** Description when the reason is "Other" */
  @Column({ type: DataType.TEXT, allowNull: true })
  reason_description: string | null

  /** Snapshot: department at request time */
  @ForeignKey(() => Department)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  current_department_id: number | null

  /** Snapshot: job role at request time */
  @ForeignKey(() => MJobRoles)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  current_job_role_id: number | null

  /** Snapshot: branch at request time */
  @ForeignKey(() => MOffices)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  current_office_id: number | null

  /** Request status ("Cancel Transfer" sets cancelled) */
  @Column({ type: DataType.ENUM('pending_processing', 'approved', 'declined', 'cancelled', 'effected'), allowNull: false, defaultValue: 'pending_processing' })
  status: 'pending_processing' | 'approved' | 'declined' | 'cancelled' | 'effected'

  /** Time the redeployment was applied to the employee record */
  @Column({ type: DataType.DATE, allowNull: true })
  effected_at: Date | null

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => Employee, 'requested_by')
  requested_by_ref: Employee

  @BelongsTo(() => Department, 'department_id')
  department: Department

  @BelongsTo(() => MJobRoles, 'job_role_id')
  job_role: MJobRoles

  @BelongsTo(() => Employee, 'proposed_supervisor_id')
  proposed_supervisor: Employee

  @BelongsTo(() => MLocation, 'location_id')
  location: MLocation

  @BelongsTo(() => Designation, 'proposed_designation_id')
  proposed_designation: Designation

  @BelongsTo(() => MPaygrade, 'proposed_paygrade_id')
  proposed_paygrade: MPaygrade

  @BelongsTo(() => MRedeploymentReason, 'reason_id')
  reason: MRedeploymentReason

  @BelongsTo(() => Department, 'current_department_id')
  current_department: Department

  @BelongsTo(() => MJobRoles, 'current_job_role_id')
  current_job_role: MJobRoles

  @BelongsTo(() => MOffices, 'current_office_id')
  current_office: MOffices
}
