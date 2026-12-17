import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_queries', timestamps: true, underscored: true })
export class DcQuery extends CommonModel {
  @Column({ type: DataType.STRING(60), allowNull: false })
  reference: string

  @Column({ type: DataType.INTEGER, allowNull: false })
  employee_id: number

  @Column({ type: DataType.INTEGER, allowNull: true })
  case_id: number | null

  @Column({ type: DataType.STRING(250), allowNull: false })
  title: string

  @Column({ type: DataType.TEXT, allowNull: false })
  content: string

  @Column({ type: DataType.INTEGER, allowNull: false })
  respond_hours: number

  @Column({ type: DataType.DATE, allowNull: false })
  due_at: Date

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  personal_email: number

  @Column({ type: DataType.JSON, allowNull: true })
  attachments: any

  @Column({ type: DataType.STRING(20), allowNull: false, defaultValue: 'sent' })
  status: string

  @Column({ type: DataType.TEXT, allowNull: true })
  response: string | null

  @Column({ type: DataType.JSON, allowNull: true })
  response_attachments: any

  @Column({ type: DataType.DATE, allowNull: true })
  responded_at: Date | null
}
