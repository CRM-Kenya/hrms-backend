import { BelongsTo, Column, DataType, ForeignKey, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Survey } from './Survey'
import { SurveyResponse } from './SurveyResponse'

/**
 * B207 - Surveys
 * Each time a survey is administered (ADMINISTRATIONS tab): participants, duration and anonymity.
 */
@Table({
  tableName: 'survey_administrations',
  timestamps: true,
  underscored: true,
})
export class SurveyAdministration extends CommonModel {
  /** Survey */
  @ForeignKey(() => Survey)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  survey_id: number

  /** Everyone or selected employee(s)/group(s) */
  @Column({ type: DataType.ENUM('everyone', 'selected'), allowNull: false, defaultValue: 'everyone' })
  participant_type: 'everyone' | 'selected'

  /** Start date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  start_date: string

  /** End date */
  @Column({ type: DataType.DATEONLY, allowNull: false })
  end_date: string

  /** Should this survey be anonymous (default No) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_anonymous: number

  /** Administration status */
  @Column({ type: DataType.ENUM('scheduled', 'open', 'closed'), allowNull: false, defaultValue: 'scheduled' })
  status: 'scheduled' | 'open' | 'closed'

  @BelongsTo(() => Survey, 'survey_id')
  survey: Survey

  @HasMany(() => SurveyResponse, 'administration_id')
  survey_responses: SurveyResponse[]
}
