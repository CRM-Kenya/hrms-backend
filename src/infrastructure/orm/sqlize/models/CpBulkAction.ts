import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_bulk_actions', timestamps: true, underscored: true })
export class CpBulkAction extends CommonModel {
  @Column({ type: DataType.STRING(200), allowNull: false })
  action: string

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  records: number
}
