import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { Module } from './Module'

/**
 * B104 - Common Approval Workflows
 * Approval delegation (HRMS.xlsx "Approval Delegation & Rerouting Management"): an approver hands their approvals to another employee for a period. Used by auto re-route when the approver is unavailable.
 */
@Table({
  tableName: 'approval_delegations',
  timestamps: true,
  underscored: true,
})
export class ApprovalDelegation extends CommonModel {
  /** Approver who delegates */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  delegator_id: number

  /** Employee who approves on their behalf */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  delegate_id: number

  /** Limit to one module (NULL = all modules) */
  @ForeignKey(() => Module)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  module_id: number | null

  /** Delegation start */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  start_date: string

  /** Delegation end */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  end_date: string

  /** Reason, e.g. on leave */
  @Column({ type: DataType.STRING(255), allowNull: true })
  reason: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, 'delegator_id')
  delegator: Employee

  @BelongsTo(() => Employee, 'delegate_id')
  delegate: Employee

  @BelongsTo(() => Module, 'module_id')
  module: Module
}
