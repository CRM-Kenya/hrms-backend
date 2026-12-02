import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { ExitRequest } from './ExitRequest'

/**
 * B206 - Exit Management
 * History of controlled changes on an exit: Change Exit Mode, Edit last working day, Re-instatement (each may need approval per General Settings).
 */
@Table({
  tableName: 'exit_request_change_logs',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class ExitRequestChangeLog extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Exit request */
  @ForeignKey(() => ExitRequest)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_request_id: number

  /** What was changed */
  @Column({ type: DataType.ENUM('exit_mode', 'last_working_day', 'reinstatement'), allowNull: false })
  change_type: 'exit_mode' | 'last_working_day' | 'reinstatement'

  /** Previous value */
  @Column({ type: DataType.STRING(100), allowNull: true })
  old_value: string | null

  /** New value */
  @Column({ type: DataType.STRING(100), allowNull: true })
  new_value: string | null

  /** Reason for change */
  @Column({ type: DataType.TEXT, allowNull: true })
  reason: string | null

  /** Applied directly or awaiting approval */
  @Column({ type: DataType.ENUM('applied', 'pending_approval', 'declined'), allowNull: false, defaultValue: 'applied' })
  status: 'applied' | 'pending_approval' | 'declined'

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => ExitRequest, 'exit_request_id')
  exit_request: ExitRequest
}
