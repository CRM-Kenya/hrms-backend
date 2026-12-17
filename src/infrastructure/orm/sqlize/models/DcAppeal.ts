import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_appeals', timestamps: true, underscored: true })
export class DcAppeal extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  sanction_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  employee_id: number

  @Column({ type: DataType.TEXT, allowNull: false })
  reason: string

  @Column({ type: DataType.JSON, allowNull: true })
  attachments: any

  @Column({ type: DataType.STRING(20), allowNull: false, defaultValue: 'pending' })
  status: string

  @Column({ type: DataType.STRING(1000), allowNull: true })
  decision_note: string | null

  @Column({ type: DataType.INTEGER, allowNull: true })
  decided_by: number | null

  @Column({ type: DataType.DATE, allowNull: true })
  decided_at: Date | null
}
