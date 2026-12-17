import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_admins', timestamps: true, underscored: true })
export class DcAdmin extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  employee_id: number

  @Column({ type: DataType.STRING(60), allowNull: false, defaultValue: 'Disciplinary' })
  role: string

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
