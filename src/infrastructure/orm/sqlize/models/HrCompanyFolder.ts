import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrCompanyDocument } from './HrCompanyDocument'

/** Self Service > Company > Documents: a folder of company documents (P&C Manual, IT Policy ...) */
@Table({ tableName: 'hr_company_folders', timestamps: true, underscored: true })
export class HrCompanyFolder extends CommonModel {
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  @Column({ type: DataType.STRING(255), allowNull: true })
  description: string | null

  /** the organization the folder is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** lowest first */
  /** who sees the folder: everyone of the organization, the chosen departments or the chosen employees */
  @Column({ type: DataType.ENUM('everyone', 'departments', 'employees'), allowNull: false, defaultValue: 'everyone' })
  visibility: 'everyone' | 'departments' | 'employees'

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  sort_order: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => HrCompanyDocument, 'folder_id')
  documents: HrCompanyDocument[]
}
