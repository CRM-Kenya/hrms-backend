import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Employee } from './Employee'
import { RequisitionRequest } from './RequisitionRequest'

/**
 * B203 - Requisition Management
 * Other employees attached to a requisition.
 */
@Table({
  tableName: 'requisition_request_employees',
  timestamps: false,
})
export class RequisitionRequestEmployee extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Requisition */
  @ForeignKey(() => RequisitionRequest)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  requisition_request_id: number

  /** Attached employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @BelongsTo(() => RequisitionRequest, 'requisition_request_id')
  requisition_request: RequisitionRequest

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee
}
