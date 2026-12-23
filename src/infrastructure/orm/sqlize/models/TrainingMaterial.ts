import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { TrainingProgram } from './TrainingProgram'

export type TMaterialType = 'presentation' | 'document' | 'recording' | 'other'

/** B301 Training Management: a slide deck, document or recording of a programme (a stored file or a link); participants only view it */
@Table({ tableName: 'training_materials', timestamps: true, underscored: true })
export class TrainingMaterial extends CommonModel {
  @ForeignKey(() => TrainingProgram)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  training_program_id: number

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string

  @Column({ type: DataType.ENUM('presentation', 'document', 'recording', 'other'), allowNull: false, defaultValue: 'document' })
  material_type: TMaterialType

  /** S3 key of the uploaded file */
  @Column({ type: DataType.TEXT, allowNull: true })
  file_path: string | null

  @Column({ type: DataType.STRING(255), allowNull: true })
  file_name: string | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  file_size: number | null

  /** a link instead of a file */
  @Column({ type: DataType.STRING(500), allowNull: true })
  link_url: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => TrainingProgram, 'training_program_id')
  program: TrainingProgram
}
