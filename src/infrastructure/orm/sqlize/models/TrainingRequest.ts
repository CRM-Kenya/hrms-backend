import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { TrainingProgram } from './TrainingProgram'

export type TTrainingRequestStatus = 'pending' | 'approved' | 'declined' | 'cancelled'

/** B301 Training Management: an employee asks for a planned programme (or a training that is not in the calendar) */
@Table({ tableName: 'training_requests', timestamps: true, underscored: true })
export class TrainingRequest extends CommonModel {
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  requested_by: number

  /** empty = a training that is not in the calendar */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  training_program_id: number | null

  @Column({ type: DataType.STRING(200), allowNull: true })
  requested_title: string | null

  @Column({ type: DataType.TEXT, allowNull: true })
  justification: string | null

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: true })
  estimated_cost: number | null

  @Column({ type: DataType.ENUM('pending', 'approved', 'declined', 'cancelled'), allowNull: false, defaultValue: 'pending' })
  status: TTrainingRequestStatus

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', constraints: false })
  employee: Employee

  @BelongsTo(() => TrainingProgram, { foreignKey: 'training_program_id', constraints: false })
  program: TrainingProgram | null
}
