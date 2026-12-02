import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { Survey } from './Survey'
import { SurveyQuestion } from './SurveyQuestion'

/**
 * B207 - Surveys
 * Questions added to a survey with their order (QUESTIONS + QUESTION ORDER tabs).
 */
@Table({
  tableName: 'survey_question_assignments',
  timestamps: true,
  underscored: true,
  updatedAt: false,
})
export class SurveyQuestionAssignment extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Survey */
  @ForeignKey(() => Survey)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  survey_id: number

  /** Library question */
  @ForeignKey(() => SurveyQuestion)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  question_id: number

  /** Order within the survey */
  @Column({ type: DataType.SMALLINT, allowNull: false, defaultValue: 0 })
  sort_order: number

  /** Compulsory in this survey */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_compulsory: number

  @Column({ type: DataType.DATE, allowNull: true })
  created_at: Date

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  created_by: number | null

  @BelongsTo(() => Survey, 'survey_id')
  survey: Survey

  @BelongsTo(() => SurveyQuestion, 'question_id')
  question: SurveyQuestion
}
