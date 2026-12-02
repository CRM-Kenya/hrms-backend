import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { ExitActivity } from './ExitActivity'

/**
 * B206 - Exit Management
 * Activities that must be completed before an activity can start (self many-to-many).
 */
@Table({
  tableName: 'exit_activity_dependencies',
  timestamps: false,
})
export class ExitActivityDependency extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Activity */
  @ForeignKey(() => ExitActivity)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  exit_activity_id: number

  /** Prerequisite activity */
  @ForeignKey(() => ExitActivity)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  depends_on_activity_id: number

  @BelongsTo(() => ExitActivity, 'exit_activity_id')
  exit_activity: ExitActivity

  @BelongsTo(() => ExitActivity, 'depends_on_activity_id')
  depends_on_activity: ExitActivity
}
