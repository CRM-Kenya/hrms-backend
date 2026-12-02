import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { EmployeeContract } from './EmployeeContract'

/**
 * B202 - HRIS Management
 * Contract requests (HRMS.xlsx HRIS: "Contract Requests - Update, extension & redeployment"). Update and extension requests are stored here; redeployment uses employee_redeployment_requests. Field list PENDING CONFIRMATION - no screen was provided.
 */
@Table({
  tableName: 'employee_contract_requests',
  timestamps: true,
  underscored: true,
})
export class EmployeeContractRequest extends CommonModel {
  /** Request reference */
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Contract concerned */
  @ForeignKey(() => EmployeeContract)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  contract_id: number | null

  /** Kind of contract request */
  @Column({ type: DataType.ENUM('update', 'extension'), allowNull: false })
  request_type: 'update' | 'extension'

  /** New contract end date (extension) */
  @Column({ type: DataType.DATEONLY, allowNull: true })
  proposed_end_date: string | null

  /** New supervisor (update) */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  proposed_supervisor_id: number | null

  /** Requested change / terms of employment */
  @Column({ type: DataType.TEXT, allowNull: true })
  details: string | null

  /** Request status */
  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled', 'effected'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'approved' | 'declined' | 'cancelled' | 'effected'

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => EmployeeContract, 'contract_id')
  contract: EmployeeContract

  @BelongsTo(() => Employee, 'proposed_supervisor_id')
  proposed_supervisor: Employee
}
