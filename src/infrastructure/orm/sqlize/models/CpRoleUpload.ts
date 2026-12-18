import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_cp_role_uploads', timestamps: true, underscored: true })
export class CpRoleUpload extends CommonModel {
  @Column({ type: DataType.INTEGER, allowNull: false })
  department_id: number

  @Column({ type: DataType.INTEGER, allowNull: false })
  job_role_id: number

  @Column({ type: DataType.STRING(250), allowNull: false })
  file_name: string

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  row_count: number
}
