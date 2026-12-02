import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { SurveyQuestion } from './SurveyQuestion'
import { SurveyResponse } from './SurveyResponse'

/**
 * B207 - Surveys
 * Answer per question of a response.
 */
@Table({
  tableName: 'survey_response_answers',
  timestamps: true,
  underscored: true,
})
export class SurveyResponseAnswer extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Response */
  @ForeignKey(() => SurveyResponse)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  response_id: number

  /** Question */
  @ForeignKey(() => SurveyQuestion)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  question_id: number

  /** Text answer */
  @Column({ type: DataType.TEXT, allowNull: true })
  answer_text: string | null

  /** Selected option(s) */
  @Column({ type: DataType.JSON, allowNull: true })
  answer_option: Record<string, unknown> | unknown[] | null

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.DATE, allowNull: true })
  updated_at: Date | null

  @BelongsTo(() => SurveyResponse, 'response_id')
  response: SurveyResponse

  @BelongsTo(() => SurveyQuestion, 'question_id')
  question: SurveyQuestion
}
