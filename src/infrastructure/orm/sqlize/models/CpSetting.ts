import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_settings', timestamps: true, underscored: true })
export class CpSetting extends CommonModel {
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  weighted: number

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 100 })
  manager_share: number

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 2 })
  decimals: number
}
