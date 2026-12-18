import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** key / value store for the Performance settings screens */
@Table({ tableName: 'hr_pf_settings', timestamps: true, underscored: true })
export class PfSetting extends CommonModel {
  @Column({ type: DataType.STRING(60), allowNull: false })
  skey: string

  @Column({ type: DataType.JSON, allowNull: false })
  svalue: unknown
}
