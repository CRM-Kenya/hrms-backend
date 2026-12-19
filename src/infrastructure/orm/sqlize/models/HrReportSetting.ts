import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_report_settings', timestamps: true, underscored: true })
export class HrReportSetting extends CommonModel {
  @Column({ type: DataType.STRING(60), allowNull: false })
  setting_key: string

  @Column({ type: DataType.JSON, allowNull: false })
  setting_value: unknown
}
