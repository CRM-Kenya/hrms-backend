import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_report_audit', timestamps: true, underscored: true })
export class HrReportAudit extends CommonModel {
  @Column({ type: DataType.STRING(40), allowNull: false })
  action: string

  @Column({ type: DataType.STRING(20), allowNull: false })
  target_type: string

  @Column({ type: DataType.STRING(40), allowNull: true })
  target_id: string | null

  @Column({ type: DataType.STRING(150), allowNull: true })
  target_name: string | null

  @Column({ type: DataType.STRING(500), allowNull: true })
  detail: string | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  actor_id: number | null
}
