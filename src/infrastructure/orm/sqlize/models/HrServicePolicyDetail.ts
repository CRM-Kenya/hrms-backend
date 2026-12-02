import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrPolicy } from './HrPolicy'

/**
 * B203 - Requisition Management
 * Service-requisition policy attributes. 1:1 with hr_policies where policy_type = service.
 */
@Table({
  tableName: 'hr_service_policy_details',
  timestamps: true,
  underscored: true,
})
export class HrServicePolicyDetail extends CommonModel {
  /** Policy header */
  @ForeignKey(() => HrPolicy)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  policy_id: number

  /** Employee can attach other concerned employees */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  allow_attach_employees: number

  /** Employee gets a signed copy / letter when applying */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  require_signed_copy: number

  /** Letter content with shortcodes */
  @Column({ type: DataType.TEXT('long'), allowNull: true })
  content: string | null

  /** [PENDING CONFIRMATION] SLA response time (source of value pending clarification) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  sla_response_hours: number | null

  /** [PENDING CONFIRMATION] SLA time to complete (pending clarification) */
  @Column({ type: DataType.SMALLINT, allowNull: true })
  sla_completion_hours: number | null

  @BelongsTo(() => HrPolicy, 'policy_id')
  policy: HrPolicy
}
