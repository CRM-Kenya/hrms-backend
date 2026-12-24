import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** HRIS > Employee Settings > Contract Types: e.g. Permanent (no end date) and Contract (ends, can be extended). */
@Table({
  tableName: 'hr_contract_types',
  timestamps: true,
  underscored: true,
})
export class HrContractType extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.STRING(50), allowNull: false })
  title: string

  @Column({ type: DataType.STRING(255), allowNull: true })
  description: string | null

  /** Contracts of this type have an end date (they can expire) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  has_end_date: number

  /** Contracts of this type can be extended */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_extendable: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
