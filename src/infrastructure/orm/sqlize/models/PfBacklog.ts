import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** one row of hr_pf_backlog: the filter columns plus the rest of the record as JSON */
@Table({ tableName: 'hr_pf_backlog', timestamps: true, underscored: true })
export class PfBacklog extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: true })
  cycle_id: number | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  employee_id: number | null

  @Column({ type: DataType.STRING(30), allowNull: true })
  status: string | null

  @Column({ type: DataType.JSON, allowNull: false })
  data: Record<string, unknown>
}
