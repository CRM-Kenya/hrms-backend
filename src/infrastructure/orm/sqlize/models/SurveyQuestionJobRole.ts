import { AutoIncrement, BelongsTo, Column, DataType, ForeignKey, Model, PrimaryKey, Table } from 'sequelize-typescript'
import { MJobRoles } from './MJobRoles'
import { SurveyQuestion } from './SurveyQuestion'

/**
 * B207 - Surveys
 * Role(s) that can answer a question.
 */
@Table({
  tableName: 'survey_question_job_roles',
  timestamps: false,
})
export class SurveyQuestionJobRole extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER.UNSIGNED)
  id: number

  /** Question */
  @ForeignKey(() => SurveyQuestion)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  question_id: number

  /** Job role allowed to answer */
  @ForeignKey(() => MJobRoles)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  job_role_id: number

  @BelongsTo(() => SurveyQuestion, 'question_id')
  question: SurveyQuestion

  @BelongsTo(() => MJobRoles, 'job_role_id')
  job_role: MJobRoles
}
