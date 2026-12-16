import { Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'

/** Exit Management > Exit benefits: general benefits and other exit benefits */
@Table({
  tableName: 'hr_exit_benefits',
  timestamps: true,
  underscored: true,
})
export class HrExitBenefit extends CommonModel {
  @Column({ type: DataType.ENUM('general', 'other'), allowNull: false, defaultValue: 'general' })
  category: 'general' | 'other'

  @Column({ type: DataType.STRING(50), allowNull: true })
  benefit_type: string | null

  @Column({ type: DataType.STRING(120), allowNull: false })
  title: string

  @Column({ type: DataType.STRING(250), allowNull: true })
  description: string | null

  @Column({ type: DataType.ENUM('percent_basic', 'percent_gross', 'fixed_amount', 'days_of_basic'), allowNull: false })
  basis: 'percent_basic' | 'percent_gross' | 'fixed_amount' | 'days_of_basic'

  @Column({ type: DataType.DECIMAL(15, 2), allowNull: false })
  value: number

  @Column({ type: DataType.ENUM('combine', 'override'), allowNull: false, defaultValue: 'combine' })
  combine_mode: 'combine' | 'override'

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number
}
