import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_sanctions', timestamps: true, underscored: true })
export class DcSanction extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  case_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  employee_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  sanction_type_id: number

  @Column({ type: DataType.DATEONLY, allowNull: false })
  start_date: string

  @Column({ type: DataType.DATEONLY, allowNull: true })
  end_date: string | null

  @Column({ type: DataType.STRING(500), allowNull: true })
  note: string | null

  @Column({ type: DataType.STRING(60), allowNull: true })
  affected_module: string | null
}
