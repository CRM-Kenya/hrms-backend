import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { SurveyQuestion } from './SurveyQuestion'

/**
 * B207 - Surveys
 * Question category master (Title, Description).
 */
@Table({
  tableName: 'm_survey_question_category',
  timestamps: true,
  underscored: true,
})
export class MSurveyQuestionCategory extends CommonModel {
  /** Category title */
  @Column({ type: DataType.STRING(150), allowNull: false })
  title: string

  /** Description */
  @Column({ type: DataType.STRING(500), allowNull: true })
  description: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => SurveyQuestion, 'category_id')
  survey_questions: SurveyQuestion[]
}
