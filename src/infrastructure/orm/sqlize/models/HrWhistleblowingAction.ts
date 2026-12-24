import { BelongsTo, Column, DataType, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { HrWhistleblowingReport } from './HrWhistleblowingReport'

export type TWbActionType = 'note' | 'investigation' | 'evidence' | 'interview' | 'decision' | 'corrective_action' | 'escalation'
export type TWbActionStatus = 'open' | 'completed' | 'cancelled'

/** B306 Whistleblowing: the case timeline (investigation steps, evidence notes, interviews, decisions, corrective actions with follow-up) */
@Table({ tableName: 'hr_whistleblowing_actions', timestamps: true, underscored: true })
export class HrWhistleblowingAction extends CommonModel {
  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  report_id: number

  @Column({ type: DataType.ENUM('note', 'investigation', 'evidence', 'interview', 'decision', 'corrective_action', 'escalation'), allowNull: false, defaultValue: 'note' })
  action_type: TWbActionType

  @Column({ type: DataType.TEXT, allowNull: false })
  details: string

  @Column({ type: DataType.DATEONLY, allowNull: true })
  action_date: string | null

  @Column({ type: DataType.DATEONLY, allowNull: true })
  due_date: string | null

  @Column({ type: DataType.ENUM('open', 'completed', 'cancelled'), allowNull: false, defaultValue: 'open' })
  status: TWbActionStatus

  /** shown to the reporter who follows the case with the tracking code */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  visible_to_reporter: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: false })
  performed_by: number

  /** 1 active, 2 deleted */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => HrWhistleblowingReport, { foreignKey: 'report_id', constraints: false })
  report: HrWhistleblowingReport

  @BelongsTo(() => Employee, { foreignKey: 'performed_by', constraints: false })
  performer: Employee
}
