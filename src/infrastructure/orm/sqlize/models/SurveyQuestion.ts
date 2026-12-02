import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { MSurveyQuestionCategory } from './MSurveyQuestionCategory'
import { SurveyQuestionAssignment } from './SurveyQuestionAssignment'
import { SurveyQuestionJobRole } from './SurveyQuestionJobRole'
import { SurveyResponseAnswer } from './SurveyResponseAnswer'

/**
 * B207 - Surveys
 * Question Library.
 */
@Table({
  tableName: 'survey_questions',
  timestamps: true,
  underscored: true,
})
export class SurveyQuestion extends CommonModel {
  /** Question title */
  @Column({ type: DataType.TEXT, allowNull: false })
  title: string

  /** [PENDING CONFIRMATION] Answer format (further formats pending clarification) */
  @Column({ type: DataType.ENUM('long_text', 'short_text', 'dropdown'), allowNull: false })
  answer_format: 'long_text' | 'short_text' | 'dropdown'

  /** Answer options (JSON array) for dropdown questions */
  @Column({ type: DataType.JSON, allowNull: true })
  options: Record<string, unknown> | unknown[] | null

  /** Question category */
  @ForeignKey(() => MSurveyQuestionCategory)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  category_id: number | null

  /** Make this question compulsory */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_compulsory: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => MSurveyQuestionCategory, 'category_id')
  category: MSurveyQuestionCategory

  @HasMany(() => SurveyQuestionJobRole, 'question_id')
  survey_question_job_roles: SurveyQuestionJobRole[]

  @HasMany(() => SurveyQuestionAssignment, 'question_id')
  survey_question_assignments: SurveyQuestionAssignment[]

  @HasMany(() => SurveyResponseAnswer, 'question_id')
  survey_response_answers: SurveyResponseAnswer[]
}
