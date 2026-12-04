import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Employee } from './Employee'

/**
 * HRIS > Audit: one row for every change made through the HRMS API (who did what, to which employee, when).
 * Written by the audit trail middleware, read by GET /hrms/audit-logs.
 */
@Table({
  tableName: 'hr_audit_logs',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class HrAuditLog extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.BIGINT.UNSIGNED)
  id: number

  /** Employee who did it */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  initiator_id: number | null

  /** Short label shown in the Actions column, e.g. "Update Employee Profile" */
  @Column({ type: DataType.STRING(120), allowNull: false })
  action: string

  /** First resource of the route, e.g. employees, leave, exit */
  @Column({ type: DataType.STRING(60), allowNull: false })
  module: string

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null

  /** Employee the action was about (employee_id of the route / body) */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  subject_employee_id: number | null

  @Column({ type: DataType.STRING(10), allowNull: false })
  http_method: string

  @Column({ type: DataType.STRING(255), allowNull: false })
  request_path: string

  @Column({ type: DataType.SMALLINT.UNSIGNED, allowNull: false })
  status_code: number

  /** Sanitised request body (secrets removed, long values cut) */
  @Column({ type: DataType.JSON, allowNull: true })
  details: Record<string, unknown> | null

  @Column({ type: DataType.STRING(64), allowNull: true })
  ip_address: string | null

  @BelongsTo(() => Employee, { foreignKey: 'initiator_id', as: 'initiator', constraints: false })
  initiator: Employee

  @BelongsTo(() => Employee, { foreignKey: 'subject_employee_id', as: 'subject', constraints: false })
  subject: Employee
}
