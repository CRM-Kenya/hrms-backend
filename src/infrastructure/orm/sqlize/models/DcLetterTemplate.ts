import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

@Table({ tableName: 'hr_dc_letter_templates', timestamps: true, underscored: true })
export class DcLetterTemplate extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(20), allowNull: false })
  letter_type: string

  @Column({ type: DataType.STRING(20), allowNull: false })
  code: string

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  @Column({ type: DataType.TEXT, allowNull: false })
  content: string

  @Column({ type: DataType.INTEGER, allowNull: true })
  respond_hours: number | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
