import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { TrainingProgram } from './TrainingProgram'

export type TParticipantStatus = 'nominated' | 'enrolled' | 'attended' | 'completed' | 'absent' | 'withdrawn'

/** B301 Training Management: an employee nominated to / attending a programme */
@Table({ tableName: 'training_participants', timestamps: true, underscored: true })
export class TrainingParticipant extends CommonModel {
  @ForeignKey(() => TrainingProgram)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  training_program_id: number

  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  training_request_id: number | null

  @Column({ type: DataType.ENUM('nominated', 'enrolled', 'attended', 'completed', 'absent', 'withdrawn'), allowNull: false, defaultValue: 'nominated' })
  status: TParticipantStatus

  @Column({ type: DataType.DECIMAL(6, 2), allowNull: true })
  cpd_hours_awarded: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  certificate_letter_id: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  feedback_response_id: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  reminder_sent_at: Date | null

  @BelongsTo(() => TrainingProgram, 'training_program_id')
  program: TrainingProgram

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', constraints: false })
  employee: Employee
}
