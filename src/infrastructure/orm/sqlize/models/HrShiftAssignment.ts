import { BelongsTo, Column, DataType, ForeignKey, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { HrShift } from './HrShift'

/** Roster: the shift an employee works on one day */
@Table({ tableName: 'hr_shift_assignments', timestamps: true, underscored: true })
export class HrShiftAssignment extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  employee_id: number

  @ForeignKey(() => HrShift)
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  shift_id: number

  @Column({ type: DataType.DATEONLY, allowNull: false })
  work_date: string

  @BelongsTo(() => HrShift, 'shift_id')
  shift: HrShift
}
