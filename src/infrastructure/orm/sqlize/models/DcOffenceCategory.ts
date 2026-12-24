import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_offence_categories', timestamps: true, underscored: true })
export class DcOffenceCategory extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
