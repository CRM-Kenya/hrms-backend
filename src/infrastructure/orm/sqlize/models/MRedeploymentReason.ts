import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { EmployeeRedeploymentRequest } from './EmployeeRedeploymentRequest'

/**
 * B202 - HRIS Management
 * Redeployment reason master (ODT: "redeployment master: id, name" - change of department, job change ...).
 */
@Table({
  tableName: 'm_redeployment_reason',
  schema: CRM_SCHEMA,
  timestamps: true,
  underscored: true,
})
export class MRedeploymentReason extends CommonModel {
  /** Reason for redeployment */
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** 1 = "Other": a description must be entered */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  requires_description: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => EmployeeRedeploymentRequest, 'reason_id')
  employee_redeployment_requests: EmployeeRedeploymentRequest[]
}
