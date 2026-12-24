import { BelongsTo, Column, DataType, HasMany, Table } from 'sequelize-typescript'
import { CommonModel } from '../commonModel'
import { Employee } from './Employee'
import { HrWhistleblowingAction } from './HrWhistleblowingAction'

export type TWbCategory = 'fraud' | 'corruption' | 'harassment' | 'safety' | 'misconduct' | 'data_misuse' | 'other'
export type TWbStatus = 'received' | 'under_review' | 'investigation' | 'resolved' | 'closed' | 'dismissed'
export type TWbPriority = 'low' | 'medium' | 'high'

/** B306 Whistleblowing: a confidential report. An anonymous one never stores who made it (reporter_id and created_by stay empty) */
@Table({ tableName: 'hr_whistleblowing_reports', timestamps: true, underscored: true })
export class HrWhistleblowingReport extends CommonModel {
  @Column({ type: DataType.STRING(20), allowNull: true })
  code: string | null

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  organization_id: number | null

  @Column({ type: DataType.ENUM('fraud', 'corruption', 'harassment', 'safety', 'misconduct', 'data_misuse', 'other'), allowNull: false, defaultValue: 'other' })
  category: TWbCategory

  @Column({ type: DataType.STRING(200), allowNull: false })
  subject: string

  @Column({ type: DataType.TEXT, allowNull: false })
  description: string

  @Column({ type: DataType.DATEONLY, allowNull: true })
  incident_date: string | null

  @Column({ type: DataType.STRING(500), allowNull: true })
  persons_involved: string | null

  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 0 })
  is_anonymous: number

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  reporter_id: number | null

  /** SHA-256 of the tracking code the reporter keeps */
  @Column({ type: DataType.CHAR(64), allowNull: false })
  tracking_hash: string

  @Column({ type: DataType.ENUM('received', 'under_review', 'investigation', 'resolved', 'closed', 'dismissed'), allowNull: false, defaultValue: 'received' })
  status: TWbStatus

  @Column({ type: DataType.ENUM('low', 'medium', 'high'), allowNull: false, defaultValue: 'medium' })
  priority: TWbPriority

  @Column({ type: DataType.INTEGER.UNSIGNED, allowNull: true })
  assigned_to: number | null

  @Column({ type: DataType.TEXT, allowNull: true })
  resolution: string | null

  @Column({ type: DataType.DATE, allowNull: true })
  closed_at: Date | null

  /** 1 active, 2 deleted */
  @Column({ type: DataType.TINYINT, allowNull: false, defaultValue: 1 })
  is_active: number

  @BelongsTo(() => Employee, { foreignKey: 'reporter_id', constraints: false })
  reporter: Employee | null

  @BelongsTo(() => Employee, { foreignKey: 'assigned_to', constraints: false })
  assignee: Employee | null

  @HasMany(() => HrWhistleblowingAction, { foreignKey: 'report_id', constraints: false })
  actions: HrWhistleblowingAction[]
}
