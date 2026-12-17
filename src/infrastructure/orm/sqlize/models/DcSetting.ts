import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_settings', timestamps: true, underscored: true })
export class DcSetting extends CommonModel {
  @Column({ type: DataType.STRING(80), allowNull: false })
  setting_key: string

  @Column({ type: DataType.JSON, allowNull: false })
  setting_value: any
}
