import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { ExitActivity } from './ExitActivity'
import { MSeparationMaster } from './MSeparationMaster'

/**
 * B206 - Exit Management
 * Applicable exit modes of an exit activity.
 */
@Table({
  tableName: 'exit_activity_exit_modes',
  timestamps: false,
})
export class ExitActivityExitMode extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Exit activity */
  @ForeignKey(() => ExitActivity)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_activity_id: number

  /** Exit mode */
  @ForeignKey(() => MSeparationMaster)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_mode_id: number

  @BelongsTo(() => ExitActivity, 'exit_activity_id')
  exit_activity: ExitActivity

  @BelongsTo(() => MSeparationMaster, 'exit_mode_id')
  exit_mode: MSeparationMaster
}
