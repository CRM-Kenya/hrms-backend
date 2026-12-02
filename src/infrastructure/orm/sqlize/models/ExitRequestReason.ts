import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { ExitRequest } from './ExitRequest'
import { MExitReason } from './MExitReason'

/**
 * B206 - Exit Management
 * Reasons selected on an exit request (several allowed unless restricted in General Settings).
 */
@Table({
  tableName: 'exit_request_reasons',
  timestamps: false,
})
export class ExitRequestReason extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Exit request */
  @ForeignKey(() => ExitRequest)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_request_id: number

  /** Exit reason */
  @ForeignKey(() => MExitReason)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_reason_id: number

  @BelongsTo(() => ExitRequest, 'exit_request_id')
  exit_request: ExitRequest

  @BelongsTo(() => MExitReason, 'exit_reason_id')
  exit_reason: MExitReason
}
