import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript'
import { HrCompanyFolder } from './HrCompanyFolder'

/** A department or an employee a restricted company folder is for */
@Table({ tableName: 'hr_company_folder_targets', timestamps: false, underscored: true })
export class HrCompanyFolderTarget extends Model {
  @ForeignKey(() => HrCompanyFolder)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  folder_id: number

  @Column({ type: DataType.ENUM('department', 'employee'), allowNull: false })
  target_type: 'department' | 'employee'

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  target_id: number
}
