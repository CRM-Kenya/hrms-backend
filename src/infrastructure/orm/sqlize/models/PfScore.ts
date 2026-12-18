import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** one row of hr_pf_scores: the filter columns plus the rest of the record as JSON */
@Table({ tableName: 'hr_pf_scores', timestamps: true, underscored: true })
export class PfScore extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: true })
  cycle_id: number | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  employee_id: number | null

  @Column({ type: DataType.STRING(30), allowNull: true })
  status: string | null

  @Column({ type: DataType.JSON, allowNull: false })
  data: Record<string, unknown>
}
