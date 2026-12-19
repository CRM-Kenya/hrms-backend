import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

export type TDashboardChart = { id: string; title: string; object_key: string; group_by: string; chart_type: 'pie' | 'donut' | 'bar' }
export type TDashboardCard = { id: string; title: string; object_key: string; metric: 'count' | 'sum' | 'avg'; property?: string }

@Table({ tableName: 'hr_report_dashboards', timestamps: true, underscored: true })
export class HrReportDashboard extends CommonModel {
  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string

  @Column({ type: DataType.STRING(255), allowNull: true })
  description: string | null

  @Column({ type: DataType.JSON, allowNull: false })
  config: { charts: TDashboardChart[]; cards: TDashboardCard[] }

  @Column({ type: DataType.INTEGER, allowNull: true })
  owner_id: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
