import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { TrainingParticipant } from './TrainingParticipant'

export type TTrainingStatus = 'planned' | 'open' | 'in_progress' | 'completed' | 'cancelled'

/** B301 Training Management: one planned training event of the annual calendar */
@Table({ tableName: 'training_programs', timestamps: true, underscored: true })
export class TrainingProgram extends CommonModel {
  /** empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null

  /** m_hr_lookup code */
  @Column({ type: DataType.STRING(50), allowNull: true })
  category: string | null

  @Column({ type: DataType.STRING(200), allowNull: true })
  provider: string | null

  @Column({ type: DataType.ENUM('in_person', 'online', 'hybrid'), allowNull: true })
  delivery_mode: 'in_person' | 'online' | 'hybrid' | null

  @Column({ type: DataType.STRING(200), allowNull: true })
  venue: string | null

  @Column({ type: DataType.DATEONLY, allowNull: false })
  start_date: string

  @Column({ type: DataType.DATEONLY, allowNull: false })
  end_date: string

  /** CPD hours awarded on completion */
  @Column({ type: DataType.DECIMAL(6, 2), allowNull: true })
  cpd_hours: number | null

  @Column({ type: DataType.SMALLINT, allowNull: true })
  capacity: number | null

  @Column({ type: DataType.SMALLINT, allowNull: true })
  calendar_year: number | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  feedback_survey_id: number | null

  /** the survey administration sent to the participants who attended */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  feedback_administration_id: number | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  certificate_template_id: number | null

  @Column({ type: DataType.ENUM('planned', 'open', 'in_progress', 'completed', 'cancelled'), allowNull: false, defaultValue: 'planned' })
  status: TTrainingStatus

  /** 1 active, 2 deleted */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => TrainingParticipant, 'training_program_id')
  participants: TrainingParticipant[]
}
