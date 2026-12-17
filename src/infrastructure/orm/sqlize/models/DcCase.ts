import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_cases', timestamps: true, underscored: true })
export class DcCase extends CommonModel {
  @Column({ type: DataType.STRING(60), allowNull: false })
  case_no: string

  @Column({ type: DataType.STRING(20), allowNull: false, defaultValue: 'case' })
  case_type: string

  @Column({ type: DataType.STRING(20), allowNull: true })
  origin: string | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  offence_id: number | null

  @Column({ type: DataType.STRING(500), allowNull: false })
  title: string

  @Column({ type: DataType.TEXT, allowNull: false })
  description: string

  @Column({ type: DataType.DATEONLY, allowNull: false })
  incident_date: string

  @Column({ type: DataType.STRING(8), allowNull: true })
  incident_time: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  severity: number

  @Column({ type: DataType.STRING(20), allowNull: false, defaultValue: 'open' })
  status: string

  @Column({ type: DataType.INTEGER, allowNull: false })
  reported_by: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_anonymous: number

  @Column({ type: DataType.JSON, allowNull: true })
  send_to: any

  @Column({ type: DataType.JSON, allowNull: true })
  attachments: any

  @Column({ type: DataType.DATE, allowNull: true })
  closed_at: Date | null

  @Column({ type: DataType.STRING(1000), allowNull: true })
  feedback: string | null
}
