import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** one row of hr_pf_objectives: the filter columns plus the rest of the record as JSON */
@Table({ tableName: 'hr_pf_objectives', timestamps: true, underscored: true })
export class PfObjective extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: true })
  cycle_id: number | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  employee_id: number | null

  /** the organization the record belongs to; empty = shared by every organization (records made before organizations were added) */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(30), allowNull: true })
  status: string | null

  @Column({ type: DataType.JSON, allowNull: false })
  data: Record<string, unknown>
}
