import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ExitActivity } from './ExitActivity'
import { SurveyAdministration } from './SurveyAdministration'
import { SurveyQuestionAssignment } from './SurveyQuestionAssignment'
import { SurveyResponse } from './SurveyResponse'

/**
 * B207 - Surveys
 * Survey header (Create survey: Title, Description).
 */
@Table({
  tableName: 'surveys',
  timestamps: true,
  underscored: true,
})
export class Survey extends CommonModel {
  /** Title */
  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string

  /** Description */
  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null

  /** Source survey when questions were copied from another survey */
  @ForeignKey(() => Survey)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  copied_from_survey_id: number | null

  /** Survey status */
  @Column({ type: DataType.ENUM('draft', 'active', 'closed'), allowNull: false, defaultValue: 'draft' })
  status: 'draft' | 'active' | 'closed'

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Survey, 'copied_from_survey_id')
  copied_from_survey: Survey

  @HasMany(() => ExitActivity, 'survey_id')
  exit_activities: ExitActivity[]

  @HasMany(() => Survey, 'copied_from_survey_id')
  surveys_by_copied_from_survey: Survey[]

  @HasMany(() => SurveyQuestionAssignment, 'survey_id')
  survey_question_assignments: SurveyQuestionAssignment[]

  @HasMany(() => SurveyAdministration, 'survey_id')
  survey_administrations: SurveyAdministration[]

  @HasMany(() => SurveyResponse, 'survey_id')
  survey_responses: SurveyResponse[]
}
