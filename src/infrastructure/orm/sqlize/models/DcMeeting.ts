import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_meetings', timestamps: true, underscored: true })
export class DcMeeting extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  case_id: number

  @Column({ type: DataType.STRING(150), allowNull: false })
  title: string

  @Column({ type: DataType.DATE, allowNull: false })
  meeting_at: Date

  @Column({ type: DataType.STRING(150), allowNull: true })
  venue: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_held: number
}
