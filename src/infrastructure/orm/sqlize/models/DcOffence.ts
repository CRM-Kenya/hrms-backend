import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_offences', timestamps: true, underscored: true })
export class DcOffence extends CommonModel {
  @Column({ type: DataType.STRING(500), allowNull: false })
  name: string

  @Column({ type: DataType.JSON, allowNull: true })
  category_ids: any

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
