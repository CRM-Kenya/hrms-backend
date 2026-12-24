import { Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { ExitRequestReason } from './ExitRequestReason'

/**
 * B206 - Exit Management
 * Exit Reasons master (Better Remuneration, Career Advancement, Study, Relocation ...). Requirement: "Need to create a master table".
 */
@Table({
  tableName: 'm_exit_reason',
  timestamps: true,
  underscored: true,
})
export class MExitReason extends CommonModel {
  /** the organization the record is for (employees.emp_doc_sponsor_id); empty = every organization */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  /** Exit reason */
  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string

  /** 0 = reason created by an employee while applying */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_system: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @HasMany(() => ExitRequestReason, 'exit_reason_id')
  exit_request_reasons: ExitRequestReason[]
}
