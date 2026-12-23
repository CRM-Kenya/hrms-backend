import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { TrainingProgram } from './TrainingProgram'

export type TTrainingNeedStatus = 'open' | 'planned' | 'closed'
export type TTrainingNeedPriority = 'low' | 'medium' | 'high'

/** B301 Training Management: training needs analysis, one need of one employee */
@Table({ tableName: 'training_needs', timestamps: true, underscored: true })
export class TrainingNeed extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** the appraisal that found the need (the performance module is not linked yet) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  appraisal_id: number | null

  @Column({ type: DataType.STRING(200), allowNull: false })
  need_title: string

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null

  @Column({ type: DataType.ENUM('low', 'medium', 'high'), allowNull: false, defaultValue: 'medium' })
  priority: TTrainingNeedPriority

  /** the programme that answers the need */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  training_program_id: number | null

  @Column({ type: DataType.ENUM('open', 'planned', 'closed'), allowNull: false, defaultValue: 'open' })
  status: TTrainingNeedStatus

  /** 1 active, 2 deleted */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, { foreignKey: 'employee_id', constraints: false })
  employee: Employee

  @BelongsTo(() => TrainingProgram, { foreignKey: 'training_program_id', constraints: false })
  program: TrainingProgram | null
}
