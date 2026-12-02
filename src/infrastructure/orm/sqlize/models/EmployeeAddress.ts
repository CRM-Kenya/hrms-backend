import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { AssignEmployeeAttachment } from './AssignEmployeeAttachment'
import { Employee } from './Employee'
import { MCountries } from './MCountries'
import { MState } from './MState'

/**
 * B102 - Employee Module Enhancements
 * Employee addresses ("+ Add Address"; several addresses per employee). Recommended over adding address columns to `employees`.
 */
@Table({
  tableName: 'employee_addresses',
  timestamps: true,
  underscored: true,
})
export class EmployeeAddress extends CommonModel {
  /** Employee */
  @ForeignKey(() => Employee)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  /** Residential address */
  @Column({ type: DataType.TEXT, allowNull: false })
  address: string

  /** Nearest Bus Stop */
  @Column({ type: DataType.STRING(150), allowNull: true })
  nearest_bus_stop: string | null

  /** Nearest Land Mark */
  @Column({ type: DataType.STRING(150), allowNull: true })
  nearest_land_mark: string | null

  /** City (free text on screen) */
  @Column({ type: DataType.STRING(100), allowNull: true })
  city: string | null

  /** Country */
  @ForeignKey(() => MCountries)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  country_id: number

  /** County (existing state/county master) */
  @ForeignKey(() => MState)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  state_id: number | null

  /** Proof of Address upload */
  @ForeignKey(() => AssignEmployeeAttachment)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  attachment_id: number | null

  /** Primary address */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_primary: number

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, 'employee_id')
  employee: Employee

  @BelongsTo(() => MCountries, 'country_id')
  country: MCountries

  @BelongsTo(() => MState, 'state_id')
  state: MState

  @BelongsTo(() => AssignEmployeeAttachment, 'attachment_id')
  attachment: AssignEmployeeAttachment
}
