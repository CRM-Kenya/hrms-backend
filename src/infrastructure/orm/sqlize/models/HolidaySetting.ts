import { CRM_SCHEMA } from '@/infrastructure/orm/sqlize/crmSchema'
import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModelMasters } from '../commonModel'
import { MLocation } from './MLocation'

@Table({ tableName: 'holidays_setting',
  schema: CRM_SCHEMA, timestamps: false })
export class HolidaySetting extends CommonModelMasters {
  @Column
  name: string

  @Column
  public year: number

  @Column
  holiday_from: string

  @Column
  holiday_to: string

  @Column
  public is_active: number

  // ---- HRMS (CRM_HRMS_CONSOLIDATED_DATABASE_WORKBOOK) ----
  /** Is Recurring (holiday repeats every year) */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_recurring: number

  /** Region / location the holiday applies to (NULL = all). Region mapping pending clarification */
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  location_id: number | null

  /** A holiday on a weekend is observed on the next working day */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  move_to_next_working_day: number

  @BelongsTo(() => MLocation, 'location_id')
  location: MLocation
}
