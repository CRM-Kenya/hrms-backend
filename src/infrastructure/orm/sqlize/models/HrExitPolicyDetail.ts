import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrPolicy } from './HrPolicy'
import { MSeparationMaster } from './MSeparationMaster'
import { Template } from './Template'

/**
 * B206 - Exit Management
 * Exit-specific attributes of a policy (General + Pay groups steps). 1:1 with hr_policies where policy_type = exit.
 */
@Table({
  tableName: 'hr_exit_policy_details',
  timestamps: true,
  underscored: true,
})
export class HrExitPolicyDetail extends CommonModel {
  /** Policy header */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Exit mode the policy is for */
  @ForeignKey(() => MSeparationMaster)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_mode_id: number

  /** Employees can cash leave balance */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_cash_leave_balance: number

  /** [PENDING CONFIRMATION] Attach benefits to this policy (benefit structure pending clarification) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  attach_benefits: number

  /** Send Certificate of Service to exiting employees */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  send_certificate_of_service: number

  /** Certificate of Service template */
  @ForeignKey(() => Template)
  @Column({ type: DataType.INTEGER, allowNull: true })
  certificate_template_id: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy

  @BelongsTo(() => MSeparationMaster, 'exit_mode_id')
  exit_mode: MSeparationMaster

  @BelongsTo(() => Template, 'certificate_template_id')
  certificate_template: Template
}
