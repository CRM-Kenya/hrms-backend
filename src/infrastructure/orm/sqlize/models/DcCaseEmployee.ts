import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_case_employees', timestamps: true, underscored: true })
export class DcCaseEmployee extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  case_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  employee_id: number
}
