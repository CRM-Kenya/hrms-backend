import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_case_notes', timestamps: true, underscored: true })
export class DcCaseNote extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  case_id: number

  @Column({ type: DataType.STRING(10), allowNull: false, defaultValue: 'comment' })
  kind: string

  @Column({ type: DataType.STRING(20), allowNull: false, defaultValue: 'admins' })
  audience: string

  @Column({ type: DataType.TEXT, allowNull: false })
  body: string

  @Column({ type: DataType.JSON, allowNull: true })
  attachments: any
}
