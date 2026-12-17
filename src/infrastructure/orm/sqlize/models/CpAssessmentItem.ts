import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_assessment_items', timestamps: true, underscored: true })
export class CpAssessmentItem extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  assessment_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  competency_id: number

  @Column({ type: DataType.TINYINT })
  expected_level?: number | null

  @Column({ type: DataType.DECIMAL(5, 2) })
  weight?: number | null

  @Column({ type: DataType.TINYINT })
  employee_rating?: number | null

  @Column({ type: DataType.STRING(1000) })
  employee_comment?: string | null

  @Column({ type: DataType.TINYINT })
  manager_rating?: number | null

  @Column({ type: DataType.STRING(1000) })
  manager_comment?: string | null

  @Column({ type: DataType.INTEGER })
  rated_by?: number | null

  @Column({ type: DataType.DECIMAL(5, 2) })
  final_score?: number | null
}
