import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, HasMany, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Employee } from './Employee'
import { ExitRequestActivity } from './ExitRequestActivity'
import { Survey } from './Survey'
import { SurveyAdministration } from './SurveyAdministration'
import { SurveyResponseAnswer } from './SurveyResponseAnswer'

/**
 * B207 - Surveys
 * One row per participant per administration with completion status ("Save Employee Survey Response").
 */
@Table({
  tableName: 'survey_responses',
  timestamps: true,
  underscored: true,
})
export class SurveyResponse extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Administration */
  @ForeignKey(() => SurveyAdministration)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  administration_id: number

  /** Survey (denormalised for reporting) */
  @ForeignKey(() => Survey)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  survey_id: number

  /** Respondent (kept for completion tracking; hidden from results when anonymous) */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  employee_id: number | null

  /** Response status */
  @Column({ type: DataType.ENUM('pending', 'in_progress', 'completed'), allowNull: false, defaultValue: 'pending' })
  status: 'pending' | 'in_progress' | 'completed'

  /** Submission time */
  @Column({ type: DataType.DATE, allowNull: true })
  submitted_at: Date | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.DATE, allowNull: true })
  updated_at: Date | null

  @BelongsTo(() => SurveyAdministration, 'administration_id')
  administration: SurveyAdministration

  @BelongsTo(() => Survey, 'survey_id')
  survey: Survey

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @HasMany(() => ExitRequestActivity, 'survey_response_id')
  exit_request_activities: ExitRequestActivity[]

  @HasMany(() => SurveyResponseAnswer, 'response_id')
  survey_response_answers: SurveyResponseAnswer[]
}
